import { Router } from 'express';
import { answerOnWhatsapp } from '../order/whatsapp-answer.service';
import {
  askAfterFailedDelivery,
  sendDeliveryConfirmation,
  sendLaunchNotice,
  tellOutForDelivery,
} from '../order/whatsapp-questions';
import {
  ShippingSheetBody,
  ShippingSheetExportQuery,
  exportShippingSheets,
  getShippingSheet,
  saveShippingSheet,
  shippingSheetSuggestions,
} from '../order/shipping-sheet.service';
import {
  ExpenseBody,
  ProfitLossQuery,
  addExpense,
  deleteExpense,
  listExpenses,
  profitLoss,
} from '../order/profit-loss.service';
import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { PaginationQuery } from '@youmart/shared-types';
import { AppError, buildApiError } from '@youmart/errors';
import {
  checkout,
  getOrder,
  getMyOrders,
  getInternalOrder,
  confirmOrder,
  cancelOrderForPaymentFailure,
  countOpenOrders,
  findPurchase,
  getSettleableItems,
  getInternalOrderItem,
  setSellerItemStatusInternal,
} from '../order/order.service';
import { adminUpdateSellerItemStatus, listSellerItems } from '../order/seller-order.service';
import { ListSellerItemsQuery } from '../order/seller-order.schema';
import { SettleableItemsQuery } from '../order/settleable.schema';
import { z } from 'zod';

const PurchaseQuery = z.object({ userId: z.string().uuid(), productId: z.string().uuid() });
import { SetSellerItemStatusBody } from '../order/item-status.schema';
import { CheckoutBody } from '../order/checkout.schema';
import { GuestTrackBody } from '../order/guest-track.schema';
import { trackOrderAsGuest } from '../order/guest-track.service';
import {
  CancelOrderBody,
  ListCancelRequestsQuery,
  ResolveCancelRequestBody,
} from '../order/cancel.schema';
import {
  approveCancelRequest,
  cancelOrderAsCustomer,
  cancelOrderItemAsCustomer,
  listCancelRequests,
  rejectCancelRequest,
} from '../order/cancel.service';
import { NotifyPreferenceBody } from '../order/notify-preference.schema';
import { getNotifyPreference, setNotifyPreference } from '../order/notify-preference.service';
import { requireAuth, requireServiceAuth, requireAdmin } from '../authMiddleware';
import { listOrdersForAssistant } from '../order/assistant-orders.service';
import { listMyReferralRewards } from '../order/referral-rewards.service';
import {
  AdminOrdersQuery,
  getAdminOrder,
  getAdminStats,
  listAdminOrders,
} from '../order/admin-order.service';
import { requireUserId } from '../authToken';

export const orderRouter: Router = Router();

// Express 5 auto-forwards rejected promises from async handlers to the
// central error handler (app.ts). Every route requires auth - an order is
// always the logged-in user's own.

// Ch7.2 hardening: a light PER-USER limit on checkout attempts (on top of
// the existing 30s double-submit guard in order.service.ts, which is an
// idempotency measure, not an abuse guard) - keyed by the authenticated
// userId (never IP, so it can't be defeated/shared by NAT'd users, and
// can't punish other users behind the same IP). Registered AFTER
// requireAuth so req.auth.userId is already populated.
const checkoutRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.auth?.userId ?? ipKeyGenerator(req.ip ?? 'unknown'),
  handler: (_req, res) => {
    res
      .status(429)
      .json(buildApiError('RATE_LIMITED', 'Too many checkout attempts, try again later'));
  },
});

// CHECKOUT SECURITY PRINCIPLE (locked): this handler NEVER reads items or
// prices from req.body - any a client sends here are silently ignored.
// The cart is read server-side and every price is re-derived from catalog
// (order.service.ts's checkout()) - the client can only say "check out my
// cart", never what's in it or what it costs. `addressId` (Ch6.1) is the
// ONE thing the client DOES contribute - which of their OWN saved
// addresses to ship to. Parsed with safeParse (not .parse()) so ANY
// validation failure (missing, wrong type, malformed uuid) surfaces as the
// exact same message, rather than zod's generic "Validation failed".
orderRouter.post('/checkout', requireAuth, checkoutRateLimiter, async (req, res) => {
  const userId = requireUserId(req);
  const parsed = CheckoutBody.safeParse(req.body);
  if (!parsed.success) {
    const badSelection = parsed.error.issues.every((issue) => issue.path[0] === 'cartItemIds');
    throw new AppError(
      'VALIDATION_ERROR',
      400,
      badSelection ? 'Invalid cart selection' : 'a shipping address is required',
    );
  }
  const order = await checkout(
    userId,
    parsed.data.addressId,
    parsed.data.cartItemIds,
    parsed.data.couponCode,
    parsed.data.billingAddressId,
  );
  res.status(201).json(order);
});

// W1: PUBLIC guest order tracking. Keyed per ORDER NUMBER (not IP): however many IPs an attacker
// rotates through, one order number gets at most 10 phone guesses per 15 minutes. The gateway adds
// its own per-IP limit on top. Body is read here only for the key; it's validated in the handler.
const guestTrackRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const raw: unknown = (req.body as { orderNumber?: unknown } | undefined)?.orderNumber;
    return typeof raw === 'string' ? `track:${raw.trim().toUpperCase().slice(0, 40)}` : 'track:-';
  },
  handler: (_req, res) => {
    res
      .status(429)
      .json(buildApiError('RATE_LIMITED', 'Too many tracking attempts, try again later'));
  },
});

orderRouter.post('/track', guestTrackRateLimiter, async (req, res) => {
  const parsed = GuestTrackBody.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError('NOT_FOUND', 404, 'No order matches that order number and phone number');
  }
  res.status(200).json(await trackOrderAsGuest(parsed.data.orderNumber, parsed.data.phone));
});

// --- Internal/service endpoints (called by payment-service, invoice-
// service, and settlement-service) - ALL SERVICE-ONLY (Ch6.5): a service
// token authenticates the CALLER, never a forwarded user token. Registered
// BEFORE the generic GET /:id below so "internal" is never swallowed as
// an :id.

// Registered BEFORE '/internal/:orderId' - otherwise "settleable" would be
// swallowed as :orderId.
orderRouter.get('/internal/settleable', requireServiceAuth, async (req, res) => {
  const query = SettleableItemsQuery.parse(req.query);
  const items = await getSettleableItems(query.sellerId, new Date(query.from), new Date(query.to));
  res.status(200).json({ items });
});

// W6: catalog-service's review submit asks "did this customer buy this product?".
orderRouter.get('/internal/purchases', requireServiceAuth, async (req, res) => {
  const query = PurchaseQuery.parse(req.query);
  res.status(200).json(await findPurchase(query.userId, query.productId));
});

// W9: auth-service refuses account deletion while an order is still in progress.
// v1.17 AI help: the signed-in customer's recent orders (notification-service's assistant).
orderRouter.get(
  '/internal/users/:userId/assistant-orders',
  requireServiceAuth,
  async (req, res) => {
    const userId = typeof req.params.userId === 'string' ? req.params.userId : '';
    res.status(200).json({ items: await listOrdersForAssistant(userId) });
  },
);

orderRouter.get('/internal/users/:userId/open-orders', requireServiceAuth, async (req, res) => {
  const userId = typeof req.params.userId === 'string' ? req.params.userId : '';
  res.status(200).json(await countOpenOrders(userId));
});

orderRouter.get('/internal/:orderId', requireServiceAuth, async (req, res) => {
  const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
  const order = await getInternalOrder(orderId);
  res.status(200).json(order);
});

// SERVICE-ONLY (Ch6.5) - invoice-service's queue worker has no forwarded
// user token at all (it's triggered by a BullMQ job, not an inbound HTTP
// request); a minted service token is what authenticates this call now.
// Returns the exact same InternalOrderView shape (incl. items) as the
// route above.
orderRouter.get('/internal/for-invoice/:orderId', requireServiceAuth, async (req, res) => {
  const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
  const order = await getInternalOrder(orderId);
  res.status(200).json(order);
});

// Internal reads/writes for logistics-service (Ch5.4). "items" as the 2nd
// segment never collides with the ":orderId" routes above/below (different
// segment counts either way).
orderRouter.get('/internal/items/:orderItemId', requireServiceAuth, async (req, res) => {
  const orderItemId = typeof req.params.orderItemId === 'string' ? req.params.orderItemId : '';
  const item = await getInternalOrderItem(orderItemId);
  res.status(200).json(item);
});

// LOGISTICS-DRIVEN seller_status transitions (PACKED->SHIPPED->DELIVERED) -
// the counterpart to the seller-driven CONFIRMED->PACKED path (Ch5.2's
// /orders/seller/items/:orderItemId/status). See order.service.ts's
// setSellerItemStatusInternal for the allowed-transitions table.
orderRouter.post(
  '/internal/items/:orderItemId/seller-status',
  requireServiceAuth,
  async (req, res) => {
    const orderItemId = typeof req.params.orderItemId === 'string' ? req.params.orderItemId : '';
    const body = SetSellerItemStatusBody.parse(req.body);
    const item = await setSellerItemStatusInternal(orderItemId, body.status);
    res.status(200).json(item);
  },
);

orderRouter.post('/internal/:orderId/confirm', requireServiceAuth, async (req, res) => {
  const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
  const method = (req.body as { paymentMethod?: unknown } | undefined)?.paymentMethod;
  await confirmOrder(orderId, method === 'COD' ? 'COD' : 'ONLINE');
  res.status(200).json({ confirmed: true });
});

// The customer's tap on a WhatsApp question (notification-service's inbound webhook).
orderRouter.post('/internal/:orderId/whatsapp-answer', requireServiceAuth, async (req, res) => {
  const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
  const action = (req.body as { action?: unknown } | undefined)?.action;
  if (
    action !== 'CONFIRM' &&
    action !== 'CANCEL' &&
    action !== 'RETRY_DELIVERY' &&
    action !== 'DATE_OPTIONS' &&
    action !== 'CHANGE_DATE'
  ) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Unknown action' } });
    return;
  }
  const rawReason = (req.body as { reason?: unknown } | undefined)?.reason;
  const reason = typeof rawReason === 'string' ? rawReason.trim().slice(0, 150) : undefined;
  const rawDate = (req.body as { date?: unknown } | undefined)?.date;
  const date =
    typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined;
  res.status(200).json(await answerOnWhatsapp(orderId, action, reason, date));
});

orderRouter.post('/internal/:orderId/cancel', requireServiceAuth, async (req, res) => {
  const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
  await cancelOrderForPaymentFailure(orderId);
  res.status(200).json({ cancelled: true });
});

// Ch7.1 fix: ADMIN-driven CONFIRMED->PACKED (see adminUpdateSellerItemStatus's
// doc comment - the default seller has no owning user, so this is the ONLY
// way its items can ever be packed/shipped/delivered/settled).
orderRouter.patch(
  '/admin/items/:orderItemId/status',
  requireAdmin('orders.manage'),
  async (req, res) => {
    const orderItemId = typeof req.params.orderItemId === 'string' ? req.params.orderItemId : '';
    const body = SetSellerItemStatusBody.parse(req.body);
    const item = await adminUpdateSellerItemStatus(orderItemId, body.status);
    res.status(200).json(item);
  },
);

// Ch7.2 hardening: admin previously had NO way to VIEW which order items
// need packing/shipping for a given seller (only the seller-owned
// GET /orders/seller/items, unreachable for the default seller) - reuses
// listSellerItems directly (it already takes sellerId as a plain
// parameter; the seller-owned route just resolves it via
// requireActiveSeller instead of a path param).
orderRouter.get(
  '/admin/sellers/:sellerId/items',
  requireAdmin('orders.manage'),
  async (req, res) => {
    const sellerId = typeof req.params.sellerId === 'string' ? req.params.sellerId : '';
    const query = ListSellerItemsQuery.parse(req.query);
    const result = await listSellerItems(sellerId, query);
    res.status(200).json(result);
  },
);

// The courier couldn't deliver: ask the customer on WhatsApp (Deliver tomorrow / Cancel).
orderRouter.post(
  '/admin/orders/:orderId/delivery-failed',
  requireAdmin('orders.manage'),
  async (req, res) => {
    const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
    const asked = await askAfterFailedDelivery(orderId);
    if (!asked)
      throw new AppError('CONFLICT', 409, 'This order has no phone number or is cancelled');
    res.status(200).json({ asked: true });
  },
);

// "Out for delivery today" on WhatsApp (an admin presses the button on the order).
orderRouter.post(
  '/admin/orders/:orderId/out-for-delivery',
  requireAdmin('orders.manage'),
  async (req, res) => {
    const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
    const told = await tellOutForDelivery(orderId);
    if (!told)
      throw new AppError('CONFLICT', 409, 'This order has no phone number or is not active');
    res.status(200).json({ told: true });
  },
);

// The admin fixes the delivery date and sends the WhatsApp "confirm your order" with it.
orderRouter.post(
  '/admin/orders/:orderId/delivery-confirm',
  requireAdmin('orders.manage'),
  async (req, res) => {
    const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
    const { deliveryDate } = z.object({ deliveryDate: z.string() }).parse(req.body);
    res.status(200).json(await sendDeliveryConfirmation(orderId, deliveryDate));
  },
);

// "We're still testing - order again after the launch" on WhatsApp (sent by hand from the order).
orderRouter.post(
  '/admin/orders/:orderId/launch-notice',
  requireAdmin('orders.manage'),
  async (req, res) => {
    const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
    res.status(200).json(await sendLaunchNotice(orderId));
  },
);

// The admins' shipping sheet (the old Excel): suggestions, export, one order's sheet.
orderRouter.get(
  '/admin/shipping-sheet/suggestions',
  requireAdmin('orders.manage'),
  async (_req, res) => {
    res.status(200).json(await shippingSheetSuggestions());
  },
);
orderRouter.get('/admin/shipping-sheet', requireAdmin('orders.manage'), async (req, res) => {
  res.status(200).json(await exportShippingSheets(ShippingSheetExportQuery.parse(req.query)));
});
orderRouter.get(
  '/admin/orders/:orderId/shipping-sheet',
  requireAdmin('orders.manage'),
  async (req, res) => {
    const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
    res.status(200).json(await getShippingSheet(orderId));
  },
);
orderRouter.put(
  '/admin/orders/:orderId/shipping-sheet',
  requireAdmin('orders.manage'),
  async (req, res) => {
    const orderId = typeof req.params.orderId === 'string' ? req.params.orderId : '';
    const body = ShippingSheetBody.parse(req.body);
    res
      .status(200)
      .json(await saveShippingSheet(orderId, body, body.by?.trim() || req.admin?.adminId || null));
  },
);

// Profit & Loss (owners / finance only): orders with their costs, and other business expenses.
orderRouter.get('/admin/profit-loss', requireAdmin('settlements.view'), async (req, res) => {
  res.status(200).json(await profitLoss(ProfitLossQuery.parse(req.query)));
});
orderRouter.get('/admin/expenses', requireAdmin('settlements.view'), async (req, res) => {
  res.status(200).json({ items: await listExpenses(ProfitLossQuery.parse(req.query)) });
});
orderRouter.post('/admin/expenses', requireAdmin('settlements.view'), async (req, res) => {
  const body = ExpenseBody.parse(req.body);
  res.status(201).json(await addExpense(body, body.by?.trim() || req.admin?.adminId || null));
});
orderRouter.delete('/admin/expenses/:id', requireAdmin('settlements.view'), async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  res.status(200).json(await deleteExpense(id));
});

// v1.14 admin dashboard: store-wide orders + overview numbers (read-only).
orderRouter.get('/admin/orders', requireAdmin('orders.manage'), async (req, res) => {
  res.status(200).json(await listAdminOrders(AdminOrdersQuery.parse(req.query)));
});

orderRouter.get('/admin/orders/:id', requireAdmin('orders.manage'), async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  res.status(200).json(await getAdminOrder(id));
});

orderRouter.get('/admin/stats', requireAdmin('orders.manage'), async (_req, res) => {
  res.status(200).json(await getAdminStats());
});

// W1: admin review of customer cancel requests for PAID orders.
orderRouter.get('/admin/cancel-requests', requireAdmin('orders.manage'), async (req, res) => {
  const query = ListCancelRequestsQuery.parse(req.query);
  res.status(200).json(await listCancelRequests(query));
});

orderRouter.post(
  '/admin/cancel-requests/:id/approve',
  requireAdmin('refunds.manage'),
  async (req, res) => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const body = ResolveCancelRequestBody.parse(req.body ?? {});
    res.status(200).json(await approveCancelRequest(id, body.note));
  },
);

orderRouter.post(
  '/admin/cancel-requests/:id/reject',
  requireAdmin('orders.manage'),
  async (req, res) => {
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const body = ResolveCancelRequestBody.parse(req.body ?? {});
    res.status(200).json({ cancelRequest: await rejectCancelRequest(id, body.note) });
  },
);

// v1.17: cancel ONE line of an order (COD -> cancelled now; paid -> cancel request).
orderRouter.post('/:id/items/:itemId/cancel', requireAuth, async (req, res) => {
  const userId = requireUserId(req);
  const id = z.string().uuid().parse(req.params.id);
  const itemId = z.string().uuid().parse(req.params.itemId);
  const body = CancelOrderBody.parse(req.body);
  const result = await cancelOrderItemAsCustomer(userId, id, itemId, body);
  res.status(result.outcome === 'CANCEL_REQUESTED' ? 202 : 200).json(result);
});

// W1: customer cancel (unpaid -> cancelled now; paid -> cancel request) - see cancel.service.ts.
orderRouter.post('/:id/cancel', requireAuth, async (req, res) => {
  const userId = requireUserId(req);
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  const body = CancelOrderBody.parse(req.body);
  const result = await cancelOrderAsCustomer(userId, id, body);
  res.status(result.outcome === 'CANCEL_REQUESTED' ? 202 : 200).json(result);
});

// W1: per-order notification channels (WhatsApp / SMS).
orderRouter.get('/:id/notify', requireAuth, async (req, res) => {
  const userId = requireUserId(req);
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  res.status(200).json(await getNotifyPreference(userId, id));
});

orderRouter.put('/:id/notify', requireAuth, async (req, res) => {
  const userId = requireUserId(req);
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  const body = NotifyPreferenceBody.parse(req.body);
  res.status(200).json(await setNotifyPreference(userId, id, body));
});

// v1.17 Refer & Earn: the signed-in customer's own rewards (amounts only).
orderRouter.get('/me/referral-rewards', requireAuth, async (req, res) => {
  res.status(200).json(await listMyReferralRewards(requireUserId(req)));
});

orderRouter.get('/', requireAuth, async (req, res) => {
  const userId = requireUserId(req);
  const query = PaginationQuery.parse(req.query);
  const result = await getMyOrders(userId, query);
  res.status(200).json(result);
});

orderRouter.get('/:id', requireAuth, async (req, res) => {
  const userId = requireUserId(req);
  const id = typeof req.params.id === 'string' ? req.params.id : '';
  const order = await getOrder(userId, id);
  res.status(200).json(order);
});
