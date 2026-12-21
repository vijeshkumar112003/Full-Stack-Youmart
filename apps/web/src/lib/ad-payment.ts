'use client';

import { ApiError, colors, formatMoney, razorpayCheckoutOptions, type AdView } from '@youmart/shared-client';
import { api } from '@/lib/api';
import { openRazorpayCheckout } from '@/lib/razorpay';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type AdPayResult =
  | { kind: 'paid'; ad: AdView }
  | { kind: 'dismissed'; message: string }
  | { kind: 'pending'; message: string }
  | { kind: 'error'; message: string };

/**
 * Pays for an approved ad by card / UPI / net banking (Razorpay Checkout) - ads are never paid
 * from the wallet, which is only for orders. Razorpay's success is confirmed straight away
 * (/payments/verify), then the ad is booked; the webhook is the backup if the browser closes.
 */
export async function payForAd(
  ad: AdView,
  prefill: { name?: string; email?: string; contact?: string },
): Promise<AdPayResult> {
  let checkout;
  try {
    checkout = await api.ads.checkout(ad.adId);
  } catch (error) {
    return {
      kind: 'error',
      message: error instanceof ApiError ? error.message : 'Could not start the payment. Please try again.',
    };
  }
  let result;
  try {
    const options = razorpayCheckoutOptions(
      {
        razorpayOrderId: checkout.razorpayOrderId,
        razorpayKeyId: checkout.razorpayKeyId,
        amount: checkout.amountPaise,
        currency: 'INR',
        orderId: ad.adId,
      },
      { orderNumber: ad.referenceCode },
      prefill,
      colors.brand.DEFAULT,
    );
    result = await openRazorpayCheckout({ ...options, description: checkout.description });
  } catch {
    return {
      kind: 'error',
      message: 'Razorpay could not be opened. Please check your connection and try again.',
    };
  }
  if (result.kind === 'dismissed') {
    return {
      kind: 'dismissed',
      message: result.lastError
        ? `Payment failed: ${result.lastError} Nothing was charged.`
        : 'Payment was not completed. Nothing was charged.',
    };
  }
  if (result.proof) await api.payments.verify(result.proof).catch(() => null);
  // Book the ad (retried while Razorpay / the webhook catches up).
  for (let i = 0; i < 12; i += 1) {
    try {
      const { ad: booked } = await api.ads.pay(ad.adId);
      return { kind: 'paid', ad: booked };
    } catch {
      await wait(2000);
    }
  }
  return {
    kind: 'pending',
    message: `Your payment of ${formatMoney(ad.amount)} is still being confirmed. Your ad will show as booked here within a few minutes - you won't be charged twice.`,
  };
}
