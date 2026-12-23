// Public affiliate-link endpoints, called server-to-server by the website
// (apps/landing: /r/<CODE> and /join/<CODE>). Nothing here returns personal
// data. Admin screens read the tables directly with the service role.
//
// GET  /affiliate/:code         -> { active, inviter, kind }  (shop: full name; person: first name)
// POST /affiliate/click         { code, source, platform, visitor }
// POST /affiliate/lead          { code, phone }  -> always { ok: true }
//
// Click and lead calls must send AFFILIATE_INGEST_SECRET in the x-affiliate-key
// header (the website does). In production a missing secret closes both
// endpoints instead of leaving them open to anyone.
import { timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';
import { normalizePhone, phoneVariants } from '../lib/phone.js';
import { TokenBudget } from '../security/admission.js';
import { CLICK_DEDUPE_MINUTES, findActiveAffiliate, inviterName, normalizeAffiliateCode, visitorHash } from '../lib/affiliates.js';

export const affiliatesRouter = Router();

// Per-process limits: a single visitor can't inflate one link, and a single
// phone can't be spammed onto many links.
const clickBudget = new TokenBudget(50_000, 20, 20);
const leadBudget = new TokenBudget(20_000, 5, 5);
// First lead wins, so one link must not be able to pre-claim a flood of
// numbers (scripted or not). A real promoter's stall won't hit 60 then 2/min.
// ponytail: per-process; move to a DB/Redis counter if the API runs >1 replica.
const leadPerAffiliateBudget = new TokenBudget(20_000, 2, 60);

export const requireIngestKey: RequestHandler = (req, _res, next) => {
  const secret = process.env.AFFILIATE_INGEST_SECRET;
  if (!secret) return process.env.NODE_ENV === 'production' ? next(new AppError(503, 'AFFILIATE_DISABLED', 'Not available.')) : next();
  const got = Buffer.from(String(req.get('x-affiliate-key') ?? ''));
  const want = Buffer.from(secret);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return next(new AppError(403, 'FORBIDDEN', 'Not allowed.'));
  next();
};

affiliatesRouter.get('/:code', async (req, res, next) => {
  try {
    const code = normalizeAffiliateCode(req.params.code);
    const affiliate = code ? await findActiveAffiliate(code) : null;
    res.set('Cache-Control', 'no-store');
    res.json({ active: !!affiliate, inviter: affiliate ? inviterName(affiliate) : null, kind: affiliate?.kind ?? null });
  } catch (err) { next(err); }
});

affiliatesRouter.post('/click', requireIngestKey, async (req, res, next) => {
  try {
    const code = normalizeAffiliateCode(req.body?.code);
    const visitor = visitorHash(req.body?.visitor);
    const source = req.body?.source === 'qr' ? 'qr' : 'link';
    const platform = ['android', 'ios'].includes(req.body?.platform) ? req.body.platform : 'other';
    if (!code || !visitor) throw new AppError(400, 'INVALID_CLICK', 'code and visitor are required.');
    if (clickBudget.claim(`${code}:${visitor}`) > 0) return res.json({ counted: false });
    const affiliate = await findActiveAffiliate(code);
    if (!affiliate) return res.json({ counted: false });
    const since = new Date(Date.now() - CLICK_DEDUPE_MINUTES * 60_000).toISOString();
    const { count, error } = await supabase
      .from('affiliate_clicks')
      .select('id', { count: 'exact', head: true })
      .eq('affiliate_id', affiliate.id)
      .eq('visitor_hash', visitor)
      .gte('created_at', since);
    if (error) throw error;
    if ((count ?? 0) > 0) return res.json({ counted: false });
    const { error: insertError } = await supabase
      .from('affiliate_clicks')
      .insert({ affiliate_id: affiliate.id, source, platform, visitor_hash: visitor });
    if (insertError) throw insertError;
    res.json({ counted: true });
  } catch (err) { next(err); }
});

affiliatesRouter.post('/lead', requireIngestKey, async (req, res, next) => {
  try {
    const code = normalizeAffiliateCode(req.body?.code);
    if (!code) throw new AppError(400, 'INVALID_CODE', 'Invalid link.');
    const phone = normalizePhone(req.body?.phone);
    // Same answer whatever happens below, so this can't be used to check
    // whether a number is already a Gloceries customer.
    const ok = () => res.json({ ok: true });
    if (leadBudget.claim(phone) > 0) return ok();
    const affiliate = await findActiveAffiliate(code);
    if (!affiliate || affiliate.phone === phone) return ok();
    if (leadPerAffiliateBudget.claim(affiliate.id) > 0) return ok();
    // Existing accounts are not new customers: no lead.
    const { data: existing, error: userError } = await supabase
      .from('users').select('id').in('phone', phoneVariants(phone)).limit(1).maybeSingle();
    if (userError) throw userError;
    if (existing) return ok();
    const { count, error } = await supabase
      .from('affiliate_leads')
      .select('id', { count: 'exact', head: true })
      .eq('affiliate_id', affiliate.id)
      .eq('phone', phone)
      .is('claimed_at', null);
    if (error) throw error;
    if ((count ?? 0) === 0) {
      const { error: insertError } = await supabase.from('affiliate_leads').insert({ affiliate_id: affiliate.id, phone });
      if (insertError) throw insertError;
    }
    ok();
  } catch (err) { next(err); }
});
