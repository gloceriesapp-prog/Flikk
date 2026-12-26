// Affiliate rules used by the admin and catalogue affiliate APIs (pure, no I/O,
// no Node imports). Must agree with backend migration 20261223100000_affiliates.sql.
export const AFFILIATE_KINDS = ['rider', 'promoter', 'shop', 'other'] as const;
export type AffiliateKind = (typeof AFFILIATE_KINDS)[number];

export const DEFAULT_AFFILIATE_BASE_URL = 'https://www.gloceries.com';

export function trimBaseUrl(value: string | undefined): string {
  return (value?.trim() || DEFAULT_AFFILIATE_BASE_URL).replace(/\/+$/, '');
}

export function affiliateLinks(code: string, base = DEFAULT_AFFILIATE_BASE_URL) {
  return { link: `${base}/r/${code}`, qrLink: `${base}/r/${code}?src=qr` };
}

// 32 symbols without 0/O/1/I: easy to read off a sticker. 32 divides 256, so
// every random byte maps without bias.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const AFFILIATE_CODE = /^[A-HJ-NP-Z2-9]{6}$/;
export function generateAffiliateCode(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

// Canonical +91XXXXXXXXXX, same as the backend's normalizePhone.
export function canonicalPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

// Old users rows may store one number as +91…, 91… or bare 10 digits.
export function phoneVariants(canonical: string): string[] {
  const local = canonical.slice(3);
  return [canonical, `91${local}`, local];
}

// 98XXX XX321: what editors see until they press Reveal.
export function maskPhone(phone: string | null | undefined): string {
  const local = (phone ?? '').replace(/\D/g, '').slice(-10);
  return local.length === 10 ? `${local.slice(0, 2)}XXX XX${local.slice(7)}` : '—';
}

export interface AffiliateStats {
  clicks: number; unique_visitors: number; leads: number; signups: number;
  ordered_customers: number; delivered_orders: number; delivered_amount: number;
}

export function toStats(row: Record<string, unknown> | null | undefined): AffiliateStats {
  const n = (k: string) => Number(row?.[k] ?? 0);
  return {
    clicks: n('clicks'), unique_visitors: n('unique_visitors'), leads: n('leads'), signups: n('signups'),
    ordered_customers: n('ordered_customers'), delivered_orders: n('delivered_orders'), delivered_amount: n('delivered_amount'),
  };
}

export interface DeliveredOrder { customer_id: string; total: number | string | null; placed_at: string }
export interface CustomerTotals { count: number; amount: number; last: string | null }

// Per customer: DELIVERED orders placed after they joined through the link.
// Callers pass delivered orders only. Times compare as instants (timestamp
// strings vary in fraction length, so string order can lie). Paise are
// summed in integers so ₹0.10 + ₹0.20 stays ₹0.30.
export function deliveredByCustomer(orders: DeliveredOrder[], joinedAt: Map<string, string>): Map<string, CustomerTotals> {
  const paise = new Map<string, { count: number; paise: number; last: string | null }>();
  for (const o of orders) {
    const joined = joinedAt.get(o.customer_id);
    if (!joined || Date.parse(o.placed_at) < Date.parse(joined)) continue;
    const e = paise.get(o.customer_id) ?? { count: 0, paise: 0, last: null };
    e.count += 1;
    e.paise += Math.round(Number(o.total ?? 0) * 100);
    if (!e.last || Date.parse(o.placed_at) > Date.parse(e.last)) e.last = o.placed_at;
    paise.set(o.customer_id, e);
  }
  return new Map([...paise].map(([id, e]) => [id, { count: e.count, amount: e.paise / 100, last: e.last }]));
}

// 30 IST days, oldest first, with link and QR visits split.
export function clicksByDay(clicks: { created_at: string; source: string }[], now = Date.now()) {
  const day = (ms: number) => new Date(ms + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const days = new Map<string, { day: string; link: number; qr: number }>();
  for (let i = 29; i >= 0; i--) { const d = day(now - i * 86_400_000); days.set(d, { day: d, link: 0, qr: 0 }); }
  for (const c of clicks) { const d = days.get(day(Date.parse(c.created_at))); if (d) d[c.source === 'qr' ? 'qr' : 'link'] += 1; }
  return [...days.values()];
}
