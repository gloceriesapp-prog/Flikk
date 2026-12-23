// Affiliate links (backend migration 20261223100000_affiliates.sql).
// Link format: https://www.gloceries.com/r/<CODE>  (QR adds ?src=qr so link
// and QR visits are counted separately). The website handles the visit.
import { randomBytes } from 'node:crypto';

export const AFFILIATE_BASE_URL = (process.env.NEXT_PUBLIC_AFFILIATE_BASE_URL?.trim() || 'https://www.gloceries.com').replace(/\/+$/, '');
export const AFFILIATE_KINDS = ['rider', 'promoter', 'shop', 'other'] as const;
export type AffiliateKind = (typeof AFFILIATE_KINDS)[number];

// 32 symbols without 0/O/1/I: easy to read off a sticker, and 32 divides 256
// so every byte maps without bias. 32^6 ≈ 1 billion codes.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function generateAffiliateCode(): string {
  return Array.from(randomBytes(6), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

export function affiliateLinks(code: string) {
  return { link: `${AFFILIATE_BASE_URL}/r/${code}`, qrLink: `${AFFILIATE_BASE_URL}/r/${code}?src=qr` };
}

// Canonical +91XXXXXXXXXX, same as the backend's normalizePhone.
export function canonicalPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

export function phoneVariants(canonical: string): string[] {
  const local = canonical.slice(3);
  return [canonical, `91${local}`, local];
}

// 98XXX XX321 — what admins see until they press Reveal.
export function maskPhone(phone: string | null | undefined): string {
  const local = (phone ?? '').replace(/\D/g, '').slice(-10);
  return local.length === 10 ? `${local.slice(0, 2)}XXX XX${local.slice(7)}` : '—';
}

export interface AffiliateStats {
  clicks: number;
  unique_visitors: number;
  leads: number;
  signups: number;
  ordered_customers: number;
  delivered_orders: number;
  delivered_amount: number;
}

export const EMPTY_STATS: AffiliateStats = { clicks: 0, unique_visitors: 0, leads: 0, signups: 0, ordered_customers: 0, delivered_orders: 0, delivered_amount: 0 };

export function toStats(row: Record<string, unknown> | null | undefined): AffiliateStats {
  if (!row) return EMPTY_STATS;
  return {
    clicks: Number(row.clicks ?? 0),
    unique_visitors: Number(row.unique_visitors ?? 0),
    leads: Number(row.leads ?? 0),
    signups: Number(row.signups ?? 0),
    ordered_customers: Number(row.ordered_customers ?? 0),
    delivered_orders: Number(row.delivered_orders ?? 0),
    delivered_amount: Number(row.delivered_amount ?? 0),
  };
}
