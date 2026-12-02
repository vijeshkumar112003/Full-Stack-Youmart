import { createHmac } from 'node:crypto';
import { config } from '../config';

/**
 * Signed download links for a customer's own invoice PDF: `<payload>.<signature>` where payload is
 * base64url JSON { o: orderId, u: userId, e: expiry (unix seconds) }. Used by the app's short
 * "open in browser" link (5 minutes) and the invoice sent on WhatsApp (v1.20, days - WhatsApp
 * fetches the PDF once when it delivers the message).
 */
export function signLink(payload: string): string {
  return createHmac('sha256', config.serviceJwtSecret)
    .update(`invoice-download-link:${payload}`)
    .digest('base64url');
}

export function makeDownloadToken(orderId: string, userId: string, ttlSeconds: number) {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ o: orderId, u: userId, e: expiresAt })).toString(
    'base64url',
  );
  return { token: `${payload}.${signLink(payload)}`, expiresAt };
}
