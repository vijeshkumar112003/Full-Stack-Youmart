import type { WhatsappOrderAction, WhatsappOrderAnswerResult } from '@youmart/service-client';
import { AppError } from '@youmart/errors';
import { prisma } from '../db';
import { cancelOrderAsCustomer } from './cancel.service';
import { dayToDate, isoDay, laterDays, prettyDay } from './delivery-date';

// The customer's tap on a WhatsApp question about their order (notification-service matches the
// tap to the question and calls this): confirm it, move its delivery to a later day, cancel it, or
// ask for delivery again. Every answer is written to the order's history, so the admins see it on
// the order.

const NOTE: Record<Exclude<WhatsappOrderAction, 'DATE_OPTIONS' | 'CHANGE_DATE'>, string> = {
  CONFIRM: 'Customer confirmed the order on WhatsApp',
  CANCEL: 'Cancelled on WhatsApp',
  RETRY_DELIVERY: 'Customer asked on WhatsApp to try delivery again (next day)',
};

export async function answerOnWhatsapp(
  orderId: string,
  action: WhatsappOrderAction,
  /** CANCEL: the customer's reason (from the list, or typed). */
  reason?: string,
  /** CHANGE_DATE: the new delivery day, "YYYY-MM-DD". */
  date?: string,
): Promise<WhatsappOrderAnswerResult> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, deletedAt: null },
    select: { id: true, userId: true, orderNumber: true, status: true, deliveryDate: true },
  });
  if (!order) throw new AppError('NOT_FOUND', 404, 'Order not found');
  const current = order.deliveryDate ? isoDay(order.deliveryDate) : null;
  const done = (outcome: WhatsappOrderAnswerResult['outcome'], deliveryDate = current) => ({
    outcome,
    orderNumber: order.orderNumber,
    deliveryDate,
  });
  if (order.status === 'CANCELLED') return done('TOO_LATE');

  // "Change date": the days the customer may pick (always after the date we gave).
  if (action === 'DATE_OPTIONS') return done('DATES');

  if (action === 'CHANGE_DATE') {
    // Only one of the offered later days - never earlier than the date we promised.
    if (!date || !current || !laterDays(current).includes(date)) {
      throw new AppError('VALIDATION_ERROR', 400, 'Pick one of the offered delivery days');
    }
    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: { deliveryDate: dayToDate(date), customerConfirmedAt: new Date() },
      });
      await tx.orderStatusHistory.create({
        data: {
          orderId,
          fromStatus: order.status,
          toStatus: order.status,
          note: `Customer moved the delivery on WhatsApp from ${prettyDay(current)} to ${prettyDay(date)} and confirmed the order`,
        },
      });
    });
    return done('DATE_CHANGED', date);
  }

  if (action === 'CANCEL') {
    // The delivery date goes with the reason, so the admins see it in the feedback.
    const when = current ? ` (delivery date was ${prettyDay(current)})` : '';
    try {
      const result = await cancelOrderAsCustomer(
        order.userId,
        orderId,
        { reason: `${reason ? `${NOTE.CANCEL}: ${reason}` : NOTE.CANCEL}${when}`.slice(0, 200) },
        { offeredOnWhatsapp: true },
      );
      return done(result.outcome === 'CANCELLED' ? 'CANCELLED' : 'CANCEL_REQUESTED');
    } catch (err) {
      // Already shipped (or otherwise past cancelling): tell the customer it's too late.
      if (err instanceof AppError && err.httpStatus === 409) return done('TOO_LATE');
      throw err;
    }
  }

  await prisma.$transaction(async (tx) => {
    if (action === 'CONFIRM') {
      await tx.order.updateMany({
        where: { id: orderId, customerConfirmedAt: null },
        data: { customerConfirmedAt: new Date() },
      });
    }
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: order.status,
        note:
          action === 'CONFIRM' && current
            ? `${NOTE.CONFIRM} (delivery ${prettyDay(current)})`
            : NOTE[action],
      },
    });
  });
  return done(action === 'CONFIRM' ? 'CONFIRMED' : 'NOTED');
}
