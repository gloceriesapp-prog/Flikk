// Affiliate links (migration 20261223100000_affiliates.sql).
// The website (apps/landing /r/<CODE>) logs clicks and collects the visitor's
// phone number as a "lead". When that phone signs in to the customer app for
// the FIRST time, attributeAffiliateSignup links the new customer to the
// affiliate. First valid lead wins and is never changed.
import { createHash } from 'node:crypto';
import { supabase } from '../db/supabase.js';
import { logger } from './logger.js';
import { getFeatureFlags } from './platformSettings.js';

export const AFFILIATE_CODE = /^[A-HJ-NP-Z2-9]{6}$/;
export const LEAD_WINDOW_DAYS = 30;
export const CLICK_DEDUPE_MINUTES = 30;

export function normalizeAffiliateCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return AFFILIATE_CODE.test(code) ? code : null;
}

// The website sends a random first-party cookie id; only its hash is stored.
export function visitorHash(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length < 16 || raw.length > 128) return null;
  return createHash('sha256').update(`affiliate-visitor:${raw}`).digest('hex');
}

// Name shown on the invite page. A shop is a business, so its full name;
// a person (rider/promoter) shows only their first name.
export function inviterName(a: { name: string; kind: string }): string {
  const name = a.name.trim().replace(/\s+/g, ' ');
  return (a.kind === 'shop' ? name : (name.split(' ')[0] ?? name)).slice(0, 40);
}

// Null while the admin has affiliates switched off: links then look unknown
// and no code earns credit. Credit already given is not touched.
export async function findActiveAffiliate(code: string) {
  if (!(await getFeatureFlags()).affiliates) return null;
  const { data, error } = await supabase
    .from('affiliates')
    .select('id, name, kind, phone, status')
    .eq('code', code)
    .maybeSingle();
  if (error) throw error;
  return data && data.status === 'active' ? data : null;
}

export type CodeSource = 'install_referrer' | 'invite_code';
export const CODE_CLAIM_WINDOW_DAYS = 7;

// Play's install referrer arrives as "utm_source=aff_ABC234&utm_medium=qr"
// (see apps/landing /app). Pulls the affiliate code out, or null.
export function codeFromInstallReferrer(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const m = /(?:^|[&?])utm_source=aff_([A-Za-z0-9]{6})(?:&|$)/.exec(raw);
  return m ? normalizeAffiliateCode(m[1]) : null;
}

async function creditByCode(userId: string, phone: string, code: string, method: CodeSource): Promise<boolean> {
  const affiliate = await findActiveAffiliate(code);
  if (!affiliate || affiliate.phone === phone) return false;
  const { data, error } = await supabase
    .from('affiliate_attributions')
    .upsert({ user_id: userId, affiliate_id: affiliate.id, method }, { onConflict: 'user_id', ignoreDuplicates: true })
    .select('user_id');
  if (error) throw error;
  return (data ?? []).length > 0;
}

// Called from /auth/otp/verify right after a brand-new customer row is
// created. Order: a phone lead from the website wins; otherwise the code the
// app sent (Play install referrer, or typed in at sign-up). Never throws:
// sign-in must not fail because of marketing data.
export async function attributeAffiliateSignup(
  userId: string,
  phone: string,
  hint?: { code: unknown; source: unknown },
): Promise<void> {
  try {
    if (!(await getFeatureFlags()).affiliates) return;
    const since = new Date(Date.now() - LEAD_WINDOW_DAYS * 86_400_000).toISOString();
    const { data: leads, error } = await supabase
      .from('affiliate_leads')
      .select('id, affiliate_id, created_at, affiliates!inner(phone, status)')
      .eq('phone', phone)
      .is('claimed_at', null)
      .gte('created_at', since)
      .order('created_at', { ascending: true })
      .limit(10);
    if (error) throw error;
    // First valid lead wins. An affiliate can't refer their own number.
    const lead = (leads ?? []).find((l) => {
      const a = l.affiliates as unknown as { phone: string; status: string } | null;
      return a && a.status === 'active' && a.phone !== phone;
    });
    if (lead) {
      const { error: insertError } = await supabase
        .from('affiliate_attributions')
        .upsert({ user_id: userId, affiliate_id: lead.affiliate_id, lead_id: lead.id, method: 'landing_phone' },
          { onConflict: 'user_id', ignoreDuplicates: true });
      if (insertError) throw insertError;
      await supabase.from('affiliate_leads').update({ claimed_at: new Date().toISOString() }).eq('phone', phone).is('claimed_at', null);
      return;
    }
    const code = normalizeAffiliateCode(hint?.code);
    const source: CodeSource = hint?.source === 'install_referrer' ? 'install_referrer' : 'invite_code';
    if (code) await creditByCode(userId, phone, code, source);
  } catch (err) {
    logger.warn({ err }, 'affiliate attribution failed; sign-in continues');
  }
}

// A customer types an affiliate code after sign-up (the app's invite-code
// box, POST /referrals/redeem). Only an account made in the last
// CODE_CLAIM_WINDOW_DAYS with no orders yet counts as "new"; one affiliate
// per customer, forever.
export async function claimAffiliateCodeAfterSignup(userId: string, code: string): Promise<'credited' | 'not_affiliate' | 'not_eligible'> {
  const normalized = normalizeAffiliateCode(code);
  if (!normalized) return 'not_affiliate';
  const affiliate = await findActiveAffiliate(normalized);
  if (!affiliate) return 'not_affiliate';
  const { data: user, error } = await supabase.from('users').select('phone, created_at').eq('id', userId).single();
  if (error) throw error;
  const fresh = Date.now() - Date.parse(user.created_at) <= CODE_CLAIM_WINDOW_DAYS * 86_400_000;
  if (!fresh) return 'not_eligible';
  const { count, error: ordersError } = await supabase.from('orders').select('id', { count: 'exact', head: true }).eq('customer_id', userId);
  if (ordersError) throw ordersError;
  if (count) return 'not_eligible';
  return (await creditByCode(userId, user.phone, normalized, 'invite_code')) ? 'credited' : 'not_eligible';
}
