'use client';

import type { Money, OrderView } from '@youmart/shared-client';
import { API_URL } from './api';

// v1.14 admin dashboard client. The admin token is a separate identity from the shopper session:
// it is kept for this browser tab only (sessionStorage) and expires on its own (API.md §2.4).

const STORAGE_KEY = 'ym_admin_session';

export interface AdminProfile {
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'OPS' | 'SUPPORT' | 'FINANCE';
  permissions: string[];
}

export interface AdminSession {
  token: string;
  expiresAt: number;
  admin: AdminProfile;
}

export class AdminApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function readAdminSession(): AdminSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as AdminSession;
    return session.expiresAt > Date.now() ? session : null;
  } catch {
    return null;
  }
}

function writeAdminSession(session: AdminSession | null): void {
  try {
    if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: the session just won't survive a reload.
  }
  window.dispatchEvent(new Event('ym-admin-session'));
}

export function signOutAdmin(): void {
  writeAdminSession(null);
}

export async function adminLogin(email: string, password: string): Promise<AdminSession> {
  const res = await fetch(`${API_URL}/admin/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const body = (await res.json().catch(() => null)) as {
    accessToken?: string;
    expiresIn?: number;
    admin?: AdminProfile;
    error?: { message?: string };
  } | null;
  if (!res.ok || !body?.accessToken || !body.admin) {
    throw new AdminApiError(
      res.status,
      res.status === 401
        ? 'That email and password don’t match an admin account.'
        : (body?.error?.message ?? 'Could not sign in. Please try again.'),
    );
  }
  const session: AdminSession = {
    token: body.accessToken,
    expiresAt: Date.now() + (body.expiresIn ?? 3600) * 1000 - 30_000,
    admin: body.admin,
  };
  writeAdminSession(session);
  return session;
}

export async function adminFetch<T>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  const session = readAdminSession();
  if (!session) {
    writeAdminSession(null);
    throw new AdminApiError(401, 'Your admin session has ended. Please sign in again.');
  }
  const res = await fetch(`${API_URL}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      authorization: `Bearer ${session.token}`,
      ...(init.body instanceof File
        ? { 'content-type': init.body.type }
        : init.body !== undefined
          ? { 'content-type': 'application/json' }
          : {}),
    },
    // A file is sent as it is (video upload); anything else as JSON.
    body:
      init.body instanceof File
        ? init.body
        : init.body !== undefined
          ? JSON.stringify(init.body)
          : undefined,
  });
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as
    (T & { error?: { message?: string } }) | null;
  if (!res.ok) {
    if (res.status === 401) writeAdminSession(null);
    throw new AdminApiError(
      res.status,
      res.status === 403
        ? 'Your admin role doesn’t allow this.'
        : (body?.error?.message ?? 'Something went wrong. Please try again.'),
    );
  }
  return body as T;
}

export const can = (session: AdminSession | null, permission: string): boolean =>
  !!session?.admin.permissions.includes(permission);

// --- Response shapes (docs/contracts/API.md v1.14) ---

export type ItemStatus =
  'PENDING' | 'CONFIRMED' | 'PACKED' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED' | 'RETURNED';

export interface AdminStats {
  today: { orders: number; revenue: Money };
  last30Days: { orders: number; revenue: Money; averageOrder: Money };
  daily: Array<{ date: string; orders: number; revenue: Money }>;
  queues: {
    toPack: number;
    toShip: number;
    inTransit: number;
    unpaid: number;
    cancelRequests: number;
    codToCollect: number;
  };
  paymentSplit: { online: number; cod: number };
  topProducts: Array<{ productId: string; title: string; quantity: number; revenue: Money }>;
}

export type OrderStage =
  'ALL' | 'TO_PACK' | 'TO_SHIP' | 'IN_TRANSIT' | 'DELIVERED' | 'UNPAID' | 'CANCELLED';

export interface AdminOrderListItem {
  orderId: string;
  orderNumber: string;
  status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'CANCELLED';
  customerName: string | null;
  customerPhone: string | null;
  city: string | null;
  itemCount: number;
  itemStatuses: ItemStatus[];
  /** The products in the order (first 4) - for the photos on the list. */
  productIds?: string[];
  /** The delivery day fixed by an admin ("YYYY-MM-DD"; null = not yet) and whether the customer
   * confirmed on WhatsApp. */
  deliveryDate?: string | null;
  customerConfirmed?: boolean;
  grandTotal: Money;
  paymentMethod: 'ONLINE' | 'COD';
  couponCode: string | null;
  createdAt: string;
}

export interface AdminOrder extends OrderView {
  userId: string;
  customer: { phone: string | null; email: string | null } | null;  /** When the customer confirmed the order on WhatsApp (null = not there). */
  customerConfirmedAt: string | null;
  /** WhatsApp answers and asks about this order, oldest first. */
  whatsappNotes: Array<{ note: string; at: string }>;
  /** When the WhatsApp "confirm your order" with the delivery date was last sent. */
  deliveryConfirmSentAt?: string | null;
  /** When the "we're still testing, order again after the launch" WhatsApp was last sent. */
  launchNoticeSentAt?: string | null;
}

/** The admins' shipping sheet for one order (GET/PUT /orders/admin/orders/:id/shipping-sheet). */
export interface ShippingSheetFields {
  amountReceivedDate: string | null;
  bankName: string | null;
  supplierName: string | null;
  supplierPhone: string | null;
  amazonOrder: string | null;
  amazonDeliveryDate: string | null;
  amazonPrice: Money | null;
  pickupAddress: string | null;
  shippingService: string | null;
  shippingDate: string | null;
  courierAmount: Money | null;
  total: Money | null;
  notes: string | null;
}
export interface ShippingSheetView {
  auto: {
    orderId: string;
    orderNumber: string;
    date: string;
    status: string;
    customerName: string | null;
    mobile: string | null;
    products: Array<{
      title: string;
      quantity: number;
      unitPrice: Money;
      lineTotal: Money;
      status: string;
    }>;
    sellingPrice: Money;
    orderValue: Money;
    paymentMethod: 'ONLINE' | 'COD';
    deliveryAddress: string | null;
    deliveryDate: string | null;
  };
  sheet: ShippingSheetFields;
  updatedBy: string | null;
  updatedAt: string | null;
}
export interface ShippingSheetSuggestions {
  suppliers: Array<{ name: string; phone: string | null; pickupAddress: string | null }>;
  banks: string[];
  shippingServices: string[];
}

/** One order on the Profit & Loss page (GET /orders/admin/profit-loss). Amounts in rupees. */
export interface ProfitLossRow {
  orderId: string;
  orderNumber: string;
  date: string;
  day: string;
  status: string;
  paymentMethod: 'ONLINE' | 'COD';
  customerName: string | null;
  orderValue: number;
  lostValue: number;
  sales: number;
  products: Array<{ title: string; quantity: number; value: number; status: string }>;
  supplierName: string | null;
  shippingService: string | null;
  bankName: string | null;
  amazonPrice: number | null;
  courierAmount: number | null;
  cost: number | null;
  amountReceivedDate: string | null;
  shippingDate: string | null;
}
export interface BusinessExpense {
  id: string;
  spentOn: string;
  category: string;
  amount: number;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
}

/** "YYYY-MM-DD" -> "Wed, 24 Dec 2026". */
export function fmtDay(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  const week = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()];
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()];
  return `${week}, ${d.getUTCDate()} ${month} ${d.getUTCFullYear()}`;
}

/** Today in India as "YYYY-MM-DD", plus `days`. */
export function indiaDay(days = 0): string {
  return new Date(Date.now() + 330 * 60_000 + days * 86_400_000).toISOString().slice(0, 10);
}

export interface Shipment {
  id: string;
  orderItemId: string;
  carrier: string | null;
  awbNumber: string | null;
  status: 'CREATED' | 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'RTO' | 'CANCELLED';
  events: Array<{ status: string; location: string | null; occurredAt: string }>;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface AdminReturn {
  id: string;
  orderItemId: string;
  userId: string;
  reason: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'PICKED_UP' | 'REFUNDED';
  refundAmount: Money | null;
  orderId: string | null;
  orderNumber: string | null;
  title: string | null;
  quantity: number | null;
  createdAt: string;
}

export interface AdminCancelRequest {
  cancelRequestId: string;
  /** v1.17 a one-item request (null = the whole order). */
  item?: { title: string; quantity: number; amount: Money } | null;
  orderId: string;
  orderNumber: string;
  grandTotal: Money;
  paymentMethod: 'ONLINE' | 'COD';
  customerName: string | null;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED';
  reason: string;
  comment: string | null;
  resolutionNote: string | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface AdminCoupon {
  id: string;
  code: string;
  title: string;
  description: string | null;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: Money;
  maxDiscount: Money | null;
  minOrderValue: Money | null;
  endsAt: string | null;
  startsAt: string | null;
  isActive: boolean;
  isPublic: boolean;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number | null;
  createdAt: string;
}

export interface AdminProduct {
  id: string;
  title: string;
  slug: string;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  imageUrl: string | null;
  category: { id: string; name: string; slug: string };
  rating: string | null;
  ratingCount: number;
  skus: Array<{
    id: string;
    skuCode: string;
    mrp: Money;
    sellingPrice: Money;
    attributes: unknown;
  }>;
  updatedAt: string;
}

/** One product in full, for the admin editor (GET /catalog/admin/products/:id). */
export interface AdminProductFull {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  hsnCode: string | null;
  gstRatePercent: string | null;
  category: { id: string; name: string; slug: string };
  skus: Array<{ id: string; skuCode: string; mrp: Money; sellingPrice: Money; attributes: Record<string, unknown> }>;
  images: Array<{ id: string; url: string; position: number }>;
  /** Not sent by every server version - treat as optional. */
  specifications?: Array<{ key: string; label: string; value: string; unit: string | null }>;
}

export interface StockLevel {
  skuId: string;
  available: number;
  reserved: number;
}

export interface AdminCustomer {
  userId: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  status: 'ACTIVE' | 'BLOCKED';
  joinedAt: string;
  lastActiveAt: string | null;
  activeDevices: number;
}

export interface AdminTicket {
  ticketId: string;
  reference: string;
  topicLabel: string;
  orderId: string | null;
  orderNumber: string | null;
  message: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  adminReply: string | null;
  /** v1.17: the AI help chat this request came from. */
  chatTranscript: string | null;
  repliedAt: string | null;
  createdAt: string;
  userId: string;
  customer: { phone: string | null; email: string | null } | null;
}

/** v1.17 a "Request restock" from YouMart AI (Admin -> Product requests). */
export interface AdminProductRequest {
  requestId: string;
  item: string;
  note: string | null;
  chatTranscript: string | null;
  status: 'OPEN' | 'RESTOCKED' | 'CLOSED';
  /** What the shopper was sent when it was marked restocked. */
  restockLabel: string | null;
  restockLink: string | null;
  notifiedAt: string | null;
  createdAt: string;
  /** Null when the shopper wasn't signed in. */
  customer: { userId: string; phone: string | null; email: string | null } | null;
  /** Open requests for the same item (same text, any case). */
  sameItemOpen: number;
}

/** v1.19 an advertisement booked in the app (Admin -> Advertisements). */
/** The default video in Home's floating window (Admin -> Advertisements). */
export interface AdminHomeVideo {
  mode: 'BUILT_IN' | 'CUSTOM' | 'OFF';
  fileMissing: boolean;
  updatedAt: string | null;
  video: { media: string[]; advertiserName: string; house: boolean } | null;
}

export interface AdminAd {
  adId: string;
  referenceCode: string;
  userId: string;
  kind: 'IMAGE' | 'VIDEO';
  advertiserName: string;
  headline: string;
  caption: string | null;
  linkUrl: string | null;
  /** API-relative media paths ("/sellers/ads/media/<file>"). */
  media: string[];
  /** The shape the advertiser picked for each media file (same order). */
  layouts?: ('PORTRAIT' | 'LANDSCAPE')[];
  startsAt: string;
  endsAt: string;
  days: number;
  pricePerDay: string;
  amount: string;
  state:
    | 'IN_REVIEW'
    | 'AWAITING_PAYMENT'
    | 'EXPIRED'
    | 'SCHEDULED'
    | 'LIVE'
    | 'ENDED'
    | 'REJECTED'
    | 'CANCELLED'
    | 'REMOVED';
  rejectReason: string | null;
  reviewedAt: string | null;
  paidAt: string | null;
  createdAt: string;
}

/** v1.19 a "Sell on YouMart" early-access application (Admin -> Seller applications). */
export interface AdminSellerApplication {
  applicationId: string;
  referenceCode: string;
  userId: string;
  businessName: string;
  contactName: string;
  /** 10 digits, no +91. */
  phone: string;
  email: string | null;
  city: string;
  businessType: 'INDIVIDUAL' | 'SHOP' | 'BRAND' | 'MANUFACTURER' | 'WHOLESALER';
  category: string;
  hasGstin: boolean;
  note: string | null;
  status: 'NEW' | 'CONTACTED' | 'SHORTLISTED' | 'ONBOARDED' | 'DECLINED';
  adminNote: string | null;
  contactedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// --- Display helpers ---

export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  PENDING: 'Awaiting payment',
  CONFIRMED: 'To pack',
  PACKED: 'Packed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  RETURNED: 'Returned',
};

/** One badge for a whole order on the admin list: the least-advanced live line wins. */
export function orderStage(order: Pick<AdminOrderListItem, 'status' | 'itemStatuses'>): {
  label: string;
  tone: Tone;
} {
  if (order.status === 'CANCELLED') return { label: 'Cancelled', tone: 'red' };
  if (order.status === 'PENDING_PAYMENT') return { label: 'Unpaid', tone: 'grey' };
  const live = order.itemStatuses.filter((s) => s !== 'CANCELLED' && s !== 'RETURNED');
  if (live.length === 0) {
    return order.itemStatuses.includes('RETURNED')
      ? { label: 'Returned', tone: 'grey' }
      : { label: 'Cancelled', tone: 'red' };
  }
  if (live.includes('CONFIRMED')) return { label: 'To pack', tone: 'amber' };
  if (live.includes('PACKED')) return { label: 'To ship', tone: 'blue' };
  if (live.includes('SHIPPED')) return { label: 'In transit', tone: 'violet' };
  return { label: 'Delivered', tone: 'green' };
}

export type Tone = 'green' | 'amber' | 'blue' | 'violet' | 'red' | 'grey';

export const fmtDateTime = (iso: string): string =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

export const fmtDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86_400) return `${Math.floor(s / 86_400)} d ago`;
  return fmtDate(iso);
}

/** The product count admin shows (fixed, as the business quotes it: 3 lakh 59 thousand 263). */
export const ADMIN_PRODUCT_TOTAL = 359_263;
