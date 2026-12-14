import { timingSafeEqual } from 'node:crypto';
import { Router, type Router as ExpressRouter } from 'express';
import { config } from '../config';
import { logger } from '../logger';
import { handleInbound } from '../whatsapp/whatsapp-questions.service';

// MSG91's inbound WhatsApp webhook: https://youmart.in/api/support/whatsapp-webhook?key=<secret>
// (set in MSG91 > WhatsApp > Webhook, "inbound" events). Always answers 200 quickly, so MSG91
// never retries; a tap that can't be matched is just logged.

export const whatsappWebhookRouter: ExpressRouter = Router();

function keyOk(given: unknown): boolean {
  const want = config.whatsappWebhookKey;
  if (!want || typeof given !== 'string') return false;
  const a = Buffer.from(given);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

whatsappWebhookRouter.post('/', (req, res) => {
  if (!keyOk(req.query.key)) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
    return;
  }
  res.status(200).json({ ok: true });
  void handleInbound(req.body)
    .then((what) => logger.warn({ what }, 'whatsapp webhook'))
    .catch((err: unknown) => logger.error({ err }, 'whatsapp webhook: failed to handle a reply'));
});
