import type { RequestHandler } from 'express';
import { supabase } from '../db/supabase.js';
import type { AuthedRequest } from '../middleware/auth.js';
import { authBucket } from '../customer-experience/authBudget.js';
import { AppError } from '../lib/errors.js';

// Shared DB quotas for costly payment mutations across replicas. Recovery reads
// and authentic webhooks remain available when a caller exhausts its quota.
export const paymentAdmission: RequestHandler = async (req: AuthedRequest, res, next) => {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
    const { data, error } = await supabase.rpc('claim_auth_budget', { p_buckets: [
      { key: authBucket('payment:account', req.user.id), limit: 30 },
      { key: authBucket('payment:ip', req.ip || req.socket.remoteAddress || 'unknown'), limit: 120 },
    ] });
    if (error || !Number.isSafeInteger(data) || data < 0) throw new AppError(503, 'PAYMENT_ADMISSION_UNAVAILABLE', 'Payment initiation is temporarily unavailable. Check your existing payment before trying again.');
    if (data > 0) { res.set('Retry-After', String(data)); throw new AppError(429, 'RATE_LIMITED', 'Please wait before starting another payment.'); }
    next();
  } catch (error) { next(error); }
};
