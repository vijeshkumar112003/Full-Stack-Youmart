import type { RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import { buildApiError } from '@youmart/errors';
import { config } from './config';

/** Same setting app.ts gives Express ('trust proxy'): production sits behind Caddy. */
const behindProxy = Number(process.env.GATEWAY_TRUSTED_PROXY_HOPS ?? 0) > 0;

/**
 * Coarse, IP-level backstop rate limit applied to EVERY request through
 * the ONE public port - a defense-in-depth addition, not a replacement for
 * any endpoint-specific limit already enforced inside a service (e.g.
 * auth-service's per-phone OTP limit is untouched and still applies on
 * top of this).
 */
export const rateLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  // Behind the proxy (production: Caddy, GATEWAY_TRUSTED_PROXY_HOPS=1) every PUBLIC request
  // carries X-Forwarded-For - Caddy always sets it from Cloudflare's CF-Connecting-IP, and the
  // gateway publishes no port of its own. A request WITHOUT it can only come from inside the
  // Docker network: the website's server-side rendering (API_INTERNAL_URL) or a one-off script.
  // Those all share the web container's single address, so counting them against one
  // per-address limit made every page 500 once ~300 page renders a minute were reached
  // (2026-12-02: category / product pages failing with RATE_LIMITED). Visitors are still
  // limited per their own address; local dev (no proxy hops) is unchanged.
  skip: (req) => behindProxy && !req.headers['x-forwarded-for'],
  handler: (_req, res) => {
    res
      .status(429)
      .json(buildApiError('RATE_LIMITED', 'Too many requests, please try again later'));
  },
});

/**
 * W1: the unauthenticated POST forms. v1.2 adds OTP requests - an OTP can now be sent to any
 * email address, so a per-IP cap sits on top of auth-service's per-identifier limits.
 */
export const PUBLIC_FORM_PATHS = [
  '/api/orders/track',
  '/api/support/messages',
  '/api/auth/otp/request',
  // v1.18 username registration (sends an OTP) and password login (guessing).
  '/api/auth/register/start',
  '/api/auth/register/verify',
  '/api/auth/login/password',
];

const publicFormLimiter = rateLimit({
  windowMs: config.publicFormRateLimitWindowMs,
  max: config.publicFormRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res
      .status(429)
      .json(buildApiError('RATE_LIMITED', 'Too many requests, please try again later'));
  },
});

export const publicFormRateLimiter: RequestHandler = (req, res, next) => {
  if (req.method === 'POST' && PUBLIC_FORM_PATHS.includes(req.path)) {
    publicFormLimiter(req, res, next);
    return;
  }
  next();
};
