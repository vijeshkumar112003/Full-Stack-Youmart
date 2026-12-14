import type { WhatsappOrderAction, WhatsappOrderAnswerResult } from '@youmart/service-client';
import { AppError } from '@youmart/errors';
import { prisma } from '../db';
import { cancelOrderAsCustomer } from './cancel.service';

// The customer's tap on a WhatsApp question about their order (notification-service matches the
// tap to the question and calls this): confirm it, cancel it, or ask for delivery again. Every
// answer is written to the order's history, so the admins see it on the order.

const NOTE: Record<WhatsappOrderAction, string> = {
  CONFIRM: 'Customer confirmed the order on WhatsApp',
  CANCEL: 'Cancelled on WhatsApp',
  RETRY_DELIVERY: 'Customer asked on WhatsApp to try delivery again (next day)',
};

export async function answerOnWhatsapp(
  orderId: string,
  action: WhatsappOrderAction,
  /** CANCEL: the customer's reason (from the list, or typed). */
  reason?: string,
): Promise<WhatsappOrderAnswerResult> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, deletedAt: null },
    select: { id: true, userId: true, orderNumber: true, status: true },
  });
  if (!order) throw new AppError('NOT_FOUND', 404, 'Order not found');
  const done = (outcome: WhatsappOrderAnswerResult['outcome']) => ({
    outcome,
    orderNumber: order.orderNumber,
  });
  if (order.status === 'CANCELLED') return done('TOO_LATE');

  if (action === 'CANCEL') {
    try {
      const result = await cancelOrderAsCustomer(
        order.userId,
        orderId,
        { reason: reason ? `${NOTE.CANCEL}: ${reason}` : NOTE.CANCEL },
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
      data: { orderId, fromStatus: order.status, toStatus: order.status, note: NOTE[action] },
    });
  });
  return done(action === 'CONFIRM' ? 'CONFIRMED' : 'NOTED');
}
