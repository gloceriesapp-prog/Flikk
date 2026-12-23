// Affiliate links (migration 20261223100000_affiliates.sql).
// The website (apps/landing /r/<CODE>) logs clicks and collects the visitor's
// phone number as a "lead". When that phone signs in to the customer app for
// the FIRST time, attributeAffiliateSignup links the new customer to the
// affiliate. First valid lead wins and is never changed.
import { createHash } from 'node:crypto';
import { supabase } from '../db/supabase.js';
import { logger } from './logger.js';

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

export async function findActiveAffiliate(code: string) {
  const { data, error } = await supabase
    .from('affiliates')
    .select('id, name, phone, status')
    .eq('code', code)
    .maybeSingle();
  if (error) throw error;
  return data && data.status === 'active' ? data : null;
}

// Called from /auth/otp/verify right after a brand-new customer row is
// created. Never throws: sign-in must not fail because of marketing data.
export async function attributeAffiliateSignup(userId: string, phone: string): Promise<void> {
  try {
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
    if (!lead) return;
    const { error: insertError } = await supabase
      .from('affiliate_attributions')
      .upsert({ user_id: userId, affiliate_id: lead.affiliate_id, lead_id: lead.id, method: 'landing_phone' },
        { onConflict: 'user_id', ignoreDuplicates: true });
    if (insertError) throw insertError;
    await supabase.from('affiliate_leads').update({ claimed_at: new Date().toISOString() }).eq('phone', phone).is('claimed_at', null);
  } catch (err) {
    logger.warn({ err }, 'affiliate attribution failed; sign-in continues');
  }
}
