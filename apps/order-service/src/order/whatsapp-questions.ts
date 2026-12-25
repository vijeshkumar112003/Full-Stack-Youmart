import { enqueueNotification } from '@youmart/notifications-client';
import { AppError } from '@youmart/errors';
import { prisma } from '../db';
import { dayToDate, longDay, prettyDay, todayInIndia } from './delivery-date';

// Sends the WhatsApp questions with reply buttons that are about an order. notification-service
// sends each question at most once per order (and skips it if its template isn't set up), and
// matches the customer's tap back to it (see whatsapp-answer.service.ts).

/** The order's history line for a launch notice (the admin order page looks for it). */
export const LAUNCH_NOTICE_NOTE = 'Launch notice sent to the customer on WhatsApp';

async function orderContact(orderId: string) {
  return prisma.order.findFirst({
    where: { id: orderId, deletedAt: null },
    select: {
      id: true,
      userId: true,
      orderNumber: true,
      status: true,
      shipPhone: true,
      shipFullName: true,
      customerConfirmedAt: true,
      paymentMethod: true,
      grandTotal: true,
    },
  });
}

const firstName = (full: string | null) => full?.trim().split(/\s+/)[0] || 'there';

/**
 * An admin fixes the delivery date and sends the WhatsApp "confirm your order" with it (Confirm
 * order / Change date / Cancel order). Nothing goes to the customer on WhatsApp when they order;
 * this is their first message. Sending again (a new date) replaces the earlier question.
 */
export async function sendDeliveryConfirmation(
  orderId: string,
  deliveryDate: string,
): Promise<{ deliveryDate: string; sentAt: string }> {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(deliveryDate) ||
    Number.isNaN(dayToDate(deliveryDate).getTime())
  ) {
    throw new AppError('VALIDATION_ERROR', 400, 'Pick a delivery date');
  }
  if (deliveryDate < todayInIndia()) {
    throw new AppError('VALIDATION_ERROR', 400, 'The delivery date cannot be in the past');
  }
  const order = await orderContact(orderId);
  if (!order) throw new AppError('NOT_FOUND', 404, 'Order not found');
  if (order.status !== 'CONFIRMED') {
    throw new AppError(
      'CONFLICT',
      409,
      order.status === 'CANCELLED' ? 'This order is cancelled' : 'This order is not paid yet',
    );
  }
  if (!order.shipPhone) throw new AppError('CONFLICT', 409, 'This order has no phone number');

  const sentAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: { deliveryDate: dayToDate(deliveryDate), deliveryConfirmSentAt: sentAt },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: order.status,
        note: `Delivery date ${prettyDay(deliveryDate)} sent to the customer on WhatsApp to confirm`,
      },
    });
  });
  await enqueueNotification({
    channel: 'WHATSAPP',
    to: order.shipPhone,
    templateKey: 'ORDER_CONFIRM_DATE',
    data: {
      customerName: firstName(order.shipFullName),
      orderNumber: order.orderNumber,
      amount: order.grandTotal.toFixed(2),
      paymentLabel: order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Paid online',
      deliveryDate: prettyDay(deliveryDate),
      orderId: order.id,
    },
    userId: order.userId,
  });
  return { deliveryDate, sentAt: sentAt.toISOString() };
}

/** YouMart's opening day ("YYYY-MM-DD"). The launch notice can only be sent before it. */
const LAUNCH_DAY = '2027-01-01';

/**
 * "We can't deliver yet - we're still testing; order again after the launch" (an admin sends it
 * from the order page). It only informs the customer: the order itself isn't cancelled or refunded.
 */
export async function sendLaunchNotice(orderId: string): Promise<{ sentAt: string }> {
  if (todayInIndia() >= LAUNCH_DAY) {
    throw new AppError('CONFLICT', 409, 'YouMart has launched, so this message no longer applies');
  }
  const order = await orderContact(orderId);
  if (!order) throw new AppError('NOT_FOUND', 404, 'Order not found');
  if (order.status === 'PENDING_PAYMENT') {
    throw new AppError('CONFLICT', 409, 'This order is not paid yet');
  }
  if (!order.shipPhone) throw new AppError('CONFLICT', 409, 'This order has no phone number');
  await enqueueNotification({
    channel: 'WHATSAPP',
    to: order.shipPhone,
    templateKey: 'LAUNCH_NOTICE',
    data: {
      customerName: firstName(order.shipFullName),
      orderNumber: order.orderNumber,
      launchDate: longDay(LAUNCH_DAY),
      orderId: order.id,
    },
    userId: order.userId,
  });
  const entry = await prisma.orderStatusHistory.create({
    data: {
      orderId,
      fromStatus: order.status,
      toStatus: order.status,
      note: LAUNCH_NOTICE_NOTE,
    },
  });
  return { sentAt: entry.createdAt.toISOString() };
}

/** "Your order is packed - deliver it?" once the first item is packed, unless the customer
 * already confirmed the order on WhatsApp. Best-effort: never fails the packing. */
export async function askReadyToShip(orderId: string): Promise<void> {
  try {
    const order = await orderContact(orderId);
    if (!order?.shipPhone || order.status !== 'CONFIRMED' || order.customerConfirmedAt) return;
    await enqueueNotification({
      channel: 'WHATSAPP',
      to: order.shipPhone,
      templateKey: 'READY_TO_SHIP',
      data: {
        customerName: firstName(order.shipFullName),
        orderNumber: order.orderNumber,
        orderId: order.id,
      },
      userId: order.userId,
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('failed to ask ready-to-ship on WhatsApp', { orderId, err });
  }
}

/** The courier couldn't deliver: ask the customer what to do (an admin presses the button). */
export async function askAfterFailedDelivery(orderId: string): Promise<boolean> {
  const order = await orderContact(orderId);
  if (!order?.shipPhone || order.status === 'CANCELLED') return false;
  await enqueueNotification({
    channel: 'WHATSAPP',
    to: order.shipPhone,
    templateKey: 'DELIVERY_FAILED',
    data: {
      customerName: firstName(order.shipFullName),
      orderNumber: order.orderNumber,
      orderId: order.id,
    },
    userId: order.userId,
  });
  await prisma.orderStatusHistory.create({
    data: {
      orderId,
      fromStatus: order.status,
      toStatus: order.status,
      note: 'Delivery attempt failed - asked the customer on WhatsApp',
    },
  });
  return true;
}

/** How long an unpaid online order waits before the "payment didn't go through" reminder. */
const PAYMENT_REMINDER_DELAY_MS = 30 * 60_000;

/** Queues the "complete your payment" WhatsApp for later; it's only sent if the order is still
 * unpaid by then. Best-effort: never fails the checkout. */
export async function remindUnpaidOrder(orderId: string): Promise<void> {
  try {
    const order = await orderContact(orderId);
    if (!order?.shipPhone || order.status !== 'PENDING_PAYMENT') return;
    await enqueueNotification(
      {
        channel: 'WHATSAPP',
        to: order.shipPhone,
        templateKey: 'PAYMENT_PENDING',
        data: {
          customerName: firstName(order.shipFullName),
          orderNumber: order.orderNumber,
          amount: order.grandTotal.toFixed(2),
          orderId: order.id,
        },
        userId: order.userId,
      },
      { delayMs: PAYMENT_REMINDER_DELAY_MS },
    );
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('failed to queue the payment reminder', { orderId, err });
  }
}

/** "Your order is out for delivery today" (an admin presses the button on the order). */
export async function tellOutForDelivery(orderId: string): Promise<boolean> {
  const order = await orderContact(orderId);
  if (!order?.shipPhone || order.status !== 'CONFIRMED') return false;
  const paymentLine =
    order.paymentMethod === 'COD'
      ? `Please keep Rs ${order.grandTotal.toFixed(2).replace(/\.00$/, '')} ready to pay (Cash on Delivery).`
      : 'It is already paid, nothing to pay at the door.';
  await enqueueNotification({
    channel: 'WHATSAPP',
    to: order.shipPhone,
    templateKey: 'OUT_FOR_DELIVERY',
    data: {
      customerName: firstName(order.shipFullName),
      orderNumber: order.orderNumber,
      paymentLine,
      orderId: order.id,
    },
    userId: order.userId,
  });
  await prisma.orderStatusHistory.create({
    data: {
      orderId,
      fromStatus: order.status,
      toStatus: order.status,
      note: 'Out for delivery - customer told on WhatsApp',
    },
  });
  return true;
}
