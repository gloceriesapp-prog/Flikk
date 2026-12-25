import { customerWelcomeOffer, markWelcomeCompletionSeen, readWelcomeStatus } from '../welcome-delivery/service.js';
import { supabase } from '../db/supabase.js';
import { randomUUID } from 'node:crypto';
import { findCheckoutAttempt, checkoutAttemptIdentity } from '../lib/checkoutAttempts.js';
import { loadCheckoutAvailability } from '../lib/checkoutEligibilityService.js';
import { Router } from 'express';
import { requireAuth, requireReadAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { AppError } from '../lib/errors.js';
import { createCheckoutQuote, createGuestEstimate } from '../lib/checkoutQuoteService.js';
import { parseTip } from '../lib/checkoutQuote.js';

export const checkoutRouter = Router();
// Price checks only read. Placing the order keeps full re-checks.
checkoutRouter.post('/quote', requireReadAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    const tip = parseTip(req.body);
    if (req.body.promo_code != null && typeof req.body.promo_code !== 'string') {
      throw new AppError(400, 'INVALID_PROMO', 'Choose a valid promo code.');
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(await createCheckoutQuote(req.body.items, req.user!.id, req.body.promo_code, req.body.address_id, tip, ...(req.get?.('X-Welcome-Device') ? [req.get('X-Welcome-Device')!] as [string] : [])));
  } catch (error) { next(error); }
});

// Guest cart bill (no sign-in): priced on the server for the browsing pin.
checkoutRouter.post('/estimate', async (req, res, next) => {
  try {
    const { lat, lng } = req.body ?? {};
    if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      throw new AppError(400, 'INVALID_COORDINATES', 'Choose your delivery location first.');
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json(await createGuestEstimate(req.body.items, { latitude: lat, longitude: lng }));
  } catch (error) { next(error); }
});

checkoutRouter.post('/availability', requireReadAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    const { eligible, scheduledEligible, issues, lines } = await loadCheckoutAvailability(req.body.items, req.user!.id, req.body.address_id);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ eligible, scheduledEligible, issues, lines });
  } catch (error) { next(error); }
});

checkoutRouter.get('/attempts/:id', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test((req.params.id ?? ''))) throw new AppError(400, 'INVALID_ATTEMPT', 'Invalid checkout attempt.');
    res.setHeader('Cache-Control', 'no-store');
    res.json(await findCheckoutAttempt(req.user!.id, (req.params.id ?? '')));
  } catch (error) { next(error); }
});

checkoutRouter.post('/attempt-id', requireAuth, requireRole('customer'), (_req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.json({ id: randomUUID() });
});

checkoutRouter.post('/attempts/:id/close', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    const kind = req.body.kind;
    if (!['order','trip'].includes(kind)) throw new AppError(400, 'INVALID_ATTEMPT', 'Invalid checkout type.');
    const identity = checkoutAttemptIdentity({ ...req.body.input, attempt_id: req.params.id }, kind);
    const { data, error } = await supabase.rpc('close_checkout_attempt', { p_customer_id: req.user!.id,
      p_attempt_id: identity.id, p_fingerprint: identity.fingerprint, p_kind: kind });
    if (error) throw error;
    res.setHeader('Cache-Control', 'no-store'); res.json(data);
  } catch (error) { next(error); }
});

// The customer's welcome ladder: every step with its state, the current one
// and whether to thank them once for finishing. The server decides visibility.
checkoutRouter.get('/welcome-offer', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.json(customerWelcomeOffer(await readWelcomeStatus(req.user!.id, req.get('X-Welcome-Device'))));
  } catch (error) { next(error); }
});

checkoutRouter.post('/welcome-offer/seen-completion', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    await markWelcomeCompletionSeen(req.user!.id);
    res.setHeader('Cache-Control', 'no-store'); res.json({ ok: true });
  } catch (error) { next(error); }
});

// Installed app versions from before the ladder still ask for the old
// three-free-deliveries offer. It no longer exists.
checkoutRouter.get('/welcome-delivery', requireAuth, requireRole('customer'), (_req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.json({ status: 'inactive', remaining: 0 });
});
