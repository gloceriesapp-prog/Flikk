import { createHmac, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import type { Request, RequestHandler } from 'express';
import { supabase } from '../db/supabase.js';
import { env } from '../config/env.js';
import { normalizePhone } from '../lib/phone.js';
import { AppError } from '../lib/errors.js';
import { TokenBudget } from '../security/admission.js';
import { logger } from '../lib/logger.js';

type Action = 'send' | 'verify' | 'partner-check' | 'refresh';
type Window = 'minute' | 'hour' | 'day';
type Rule = { by: 'ip' | 'phone'; window: Window; limit: number };

// OTP SMS cost money and are the usual abuse target, so `send` is capped per
// number at the common standard (1/min, 5/hour, 10/day — enough for typos and
// late SMS, too few for SMS pumping) and per network (30/min, 200/day).
// Day/hour windows follow India time (migration 20261222150000).
export const AUTH_LIMITS: Record<Action, Rule[]> = {
  send: [
    { by: 'ip', window: 'minute', limit: 30 },
    { by: 'ip', window: 'day', limit: 200 },
    { by: 'phone', window: 'minute', limit: 1 },
    { by: 'phone', window: 'hour', limit: 5 },
    { by: 'phone', window: 'day', limit: 10 },
  ],
  // A code allows 5 guesses and sends are capped, so guessing is already
  // bounded; these cap it lower. Attempts are counted before the code is
  // checked, so the per-network day cap is what stops one machine from using up
  // many numbers' day. Above send's 200: mobile networks share addresses.
  verify: [
    { by: 'ip', window: 'minute', limit: 120 },
    { by: 'ip', window: 'day', limit: 400 },
    { by: 'phone', window: 'minute', limit: 5 },
    { by: 'phone', window: 'hour', limit: 10 },
    { by: 'phone', window: 'day', limit: 20 },
  ],
  'partner-check': [{ by: 'ip', window: 'minute', limit: 60 }, { by: 'phone', window: 'minute', limit: 5 }],
  refresh: [{ by: 'ip', window: 'minute', limit: 120 }],
};

// The mobile website calls the API from its own server, so every shopper
// would share one IP budget. It forwards the shopper's IP with a shared
// secret (WEB_CLIENT_IP_SECRET); only then is that IP used. Anyone else
// sending the header is ignored.
export function clientIp(req: Pick<Request, 'ip' | 'socket'> & { get?: (name: string) => string | undefined }): string {
  const secret = process.env.WEB_CLIENT_IP_SECRET;
  const claimed = req.get?.('x-gloceries-client-ip')?.trim();
  const key = req.get?.('x-gloceries-web-key');
  if (secret && claimed && key && isIP(claimed) && key.length === secret.length && timingSafeEqual(Buffer.from(key), Buffer.from(secret))) {
    return claimed;
  }
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

// A rate-limit counter being unavailable must NEVER take down all sign-in.
// When the durable `claim_auth_budget` RPC errors (DB blip/outage/missing),
// we degrade to this per-replica in-memory limiter instead of 503-ing every
// auth request. Loose by design — bounded abuse during an outage, while the
// per-IP edge admission limiter and the SMS provider still apply.
const fallbackBudget = new TokenBudget(50000, 120, 60);
let lastRpcErrorLog = 0;
export function authBucket(action: string, subject: string): string {
  return createHmac('sha256', process.env.AUTH_BUDGET_SECRET || env.supabaseServiceRoleKey).update(`${action}:${subject}`).digest('hex');
}
function rateLimitMessage(action: Action, wait: number): string {
  if (wait <= 60) return 'Too many attempts. Wait a minute and try again.';
  if (action === 'verify') return `Too many wrong codes for this number. Please try again ${wait > 3600 ? 'tomorrow' : 'later'}.`;
  return wait > 3600 ? 'Too many codes requested for this number today. Please try again tomorrow.'
    : 'Too many codes requested. Please try again in a little while.';
}
export function authBudget(action: Action): RequestHandler {
  return async (req, res, next) => {
    try {
      const ip = clientIp(req);
      const phone = AUTH_LIMITS[action].some((rule) => rule.by === 'phone') ? normalizePhone(req.body?.phone) : '';
      // Minute buckets keep their original key so live counters carry over.
      const buckets = AUTH_LIMITS[action].map(({ by, window, limit }) => ({
        key: authBucket(window === 'minute' ? `${action}:${by}` : `${action}:${by}:${window}`, by === 'ip' ? ip : phone),
        limit,
        window,
      }));
      const { data, error } = await supabase.rpc('claim_auth_budget', { p_buckets: buckets });
      if (error) {
        // Durable counter unreachable → degrade to the in-process limiter and
        // log (throttled), rather than 503-ing all authentication.
        const now = Date.now();
        if (now - lastRpcErrorLog > 30000) {
          lastRpcErrorLog = now;
          logger.warn({ err: error, action }, 'claim_auth_budget unavailable; using in-process rate-limit fallback');
        }
        const retry = Math.max(0, ...buckets.filter((b) => b.window === 'minute').map((b) => fallbackBudget.claim(b.key)));
        if (retry > 0) {
          res.set('Retry-After', String(retry));
          throw new AppError(429, 'AUTH_RATE_LIMITED', 'Too many attempts. Wait a minute and try again.');
        }
        next();
        return;
      }
      if (!Number.isSafeInteger(data) || data < 0) {
        // Unexpected RPC shape: fail open (allow) rather than block all sign-in.
        logger.error({ data, action }, 'claim_auth_budget returned an unexpected value');
        next();
        return;
      }
      if (data > 0) {
        res.set('Retry-After', String(data));
        throw new AppError(429, 'AUTH_RATE_LIMITED', rateLimitMessage(action, data));
      }
      next();
    } catch (error) { next(error); }
  };
}
export async function pruneAuthBudgets() {
  const { error } = await supabase.rpc('prune_auth_budgets');
  if (error) throw error;
}
