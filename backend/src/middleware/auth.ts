// Role-scoped auth. Source: specs/00-foundation/auth-and-roles.md
// Role is always looked up server-side from users.role — never trusted from a
// client-supplied claim/header/body field.

import type { NextFunction, Request, Response } from 'express';
import { accountAdmission } from '../security/admission.js';
import { authenticate } from '../auth/authenticate.js';
import { partnerSuspendedError, partnerSuspension } from '../auth/partnerSuspension.js';
import { riderSuspendedError, riderSuspension } from '../auth/riderSuspension.js';
import { AppError } from '../lib/errors.js';
import type { Role } from '../lib/orderStateMachine.js';

export interface AuthedRequest extends Request {
  user?: { id: string; role: Role; isApproved: boolean };
}

async function authenticateRequest(req: AuthedRequest, res: Response, next: NextFunction, readOnly: boolean) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  if (!token) return next(new AppError(401, 'UNAUTHENTICATED', 'Missing session token.'));

  try {
    if (req.user) return next(); // Upload admission already verified this request.
    req.user = await authenticate(token, !readOnly && !['GET', 'HEAD', 'OPTIONS'].includes(req.method));
    const retry = accountAdmission(req.user.id);
    if (retry) {
      res.set('Retry-After', String(retry));
      throw new AppError(429, 'ACCOUNT_RATE_LIMITED', 'Please wait briefly and try again.');
    }
    next();
  } catch (error) { next(error); }
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  return authenticateRequest(req, res, next, false);
}

// For POST routes that only read (a cart price check), not writes. They use
// the same short-lived session cache as GET requests instead of re-checking
// with Supabase Auth on every call. Anything that writes, pays or places an
// order must keep requireAuth, which always re-checks.
export async function requireReadAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  return authenticateRequest(req, res, next, true);
}

export function requireRole(...roles: Role[]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError(401, 'UNAUTHENTICATED', 'Missing session.'));
    if (!roles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Role not permitted for this endpoint.'));
    }
    next();
  };
}

// store_owner / rider only — customer and admin are never gated on is_approved.
// See auth-and-roles.md: this must block the entire app surface, not just some actions.
export function requireApproved(req: AuthedRequest, _res: Response, next: NextFunction) {
  if (!req.user) return next(new AppError(401, 'UNAUTHENTICATED', 'Missing session.'));
  const gatedRoles: Role[] = ['store_owner', 'rider'];
  if (gatedRoles.includes(req.user.role) && !req.user.isApproved) {
    return next(new AppError(403, 'PENDING_APPROVAL', 'Account is pending admin approval.'));
  }
  next();
}

// store_owner only: an admin-suspended partner account (migration 114) is
// refused on every partner surface with the reason, so the apps can show a
// blocking "account suspended" screen instead of a generic error.
export async function requireActivePartner(req: AuthedRequest, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'store_owner') return next();
  try {
    const status = await partnerSuspension(req.user.id);
    if (status.suspended) return next(partnerSuspendedError(status.reason));
    next();
  } catch (error) { next(error); }
}

// rider only: the mirror of requireActivePartner. An admin-suspended rider
// (migration 110's riders.is_active=false) is refused on every rider data
// route with RIDER_SUSPENDED and the reason, so the rider app shows a
// blocking "account suspended" screen instead of silently serving
// assignments/earnings/profile to a rider the founder has taken offline.
export async function requireActiveRider(req: AuthedRequest, _res: Response, next: NextFunction) {
  if (req.user?.role !== 'rider') return next();
  try {
    const status = await riderSuspension(req.user.id);
    if (status.suspended) return next(riderSuspendedError(status.reason));
    next();
  } catch (error) { next(error); }
}
