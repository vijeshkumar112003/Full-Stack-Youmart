import type { Money } from '@youmart/shared-types';
import { AppError } from '@youmart/errors';
import { prisma } from '../db';
import { config } from '../config';
import { razorpay } from '../razorpayClient';
import { logger } from '../logger';
import { sellerClient } from '../serviceClients';
import { moneyToPaise } from './money-paise';

// Advertisements are paid by card / UPI / net banking (Razorpay Checkout), like a wallet top-up -
// never from the wallet, which is only for orders. seller-service asks for a checkout; the browser
// / app pays; the verify call or Razorpay's webhook marks the payment PAID and tells seller-service
// the ad is paid.

export interface AdCheckout {
  razorpayOrderId: string;
  razorpayKeyId: string;
  amountPaise: number;
  currency: string;
}

/** A Razorpay order for an ad's amount (seller-service already checked the ad can be paid). */
export async function createAdCheckout(
  userId: string,
  input: { adId: string; amount: Money; reference: string },
): Promise<AdCheckout> {
  const amountPaise = moneyToPaise(input.amount);
  if (!(amountPaise > 0)) throw new AppError('VALIDATION_ERROR', 400, 'Nothing to pay');
  const row = await prisma.adPayment.create({
    data: { adId: input.adId, userId, amount: input.amount, status: 'CREATED' },
  });
  const order = await razorpay.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt: `ad_${input.reference}`.slice(0, 40),
    notes: { purpose: 'advertisement', adId: input.adId, adPaymentId: row.id },
  });
  await prisma.adPayment.update({ where: { id: row.id }, data: { razorpayOrderId: order.id } });
  return {
    razorpayOrderId: order.id,
    razorpayKeyId: config.razorpayKeyId,
    amountPaise,
    currency: 'INR',
  };
}

/** The ad payment behind a Razorpay order (null = not an ad). */
export function findAdPayment(razorpayOrderId: string) {
  return prisma.adPayment.findFirst({ where: { razorpayOrderId } });
}

/** Razorpay captured an ad's payment: mark it PAID and tell seller-service. Idempotent. */
export async function handleAdCaptured(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  amountPaise: number,
): Promise<boolean> {
  const row = await findAdPayment(razorpayOrderId);
  if (!row) return false;
  if (moneyToPaise(row.amount.toFixed(2) as Money) !== amountPaise) {
    throw new AppError('VALIDATION_ERROR', 400, 'Payment amount does not match the ad');
  }
  await prisma.adPayment.updateMany({
    where: { id: row.id, status: { not: 'PAID' } },
    data: { status: 'PAID', razorpayPaymentId },
  });
  // Best-effort: the advertiser's app also asks seller-service to check, so a missed call here
  // is caught when they come back.
  await sellerClient?.markAdPaid(row.adId).catch((err: unknown) => {
    logger.warn({ err, adId: row.adId }, 'ad paid, but seller-service could not be told yet');
  });
  return true;
}

/** Whether an ad has a captured payment (seller-service asks before showing it as paid). */
export async function adPaymentStatus(adId: string): Promise<{ paid: boolean }> {
  const paid = await prisma.adPayment.findFirst({
    where: { adId, status: 'PAID' },
    select: { id: true },
  });
  return { paid: paid !== null };
}
