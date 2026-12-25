import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { AppError } from './errors.js';
import { calculateCheckoutBill, type CheckoutBill } from '../../../packages/shared/money/index.js';
import { checkoutLineKey, type PricedCheckoutItem } from './checkoutItems.js';

export const QUOTE_TTL_MS = 5 * 60 * 1000;

// The bill maths: packages/shared/money. All values are rupees.
export { calculateCheckoutBill };

export interface QuoteSnapshot {
  items: PricedCheckoutItem[];
  bill: CheckoutBill;
  promoCodeId: string | null;
  address?: { id: string; zone_id: string; latitude: number | null; longitude: number | null };
}

export function quoteVersion(snapshot: QuoteSnapshot): string {
  const items = [...snapshot.items].sort((a, b) => checkoutLineKey(a.product_id, a.variant_id, a.cut_size, a.option_id, a.serving).localeCompare(checkoutLineKey(b.product_id, b.variant_id, b.cut_size, b.option_id, b.serving)));
  return createHash('sha256').update(JSON.stringify({ ...snapshot, items })).digest('hex');
}

function signature(payload: string, secret: string): Buffer {
  return createHmac('sha256', secret).update(`checkout-quote:v1:${payload}`).digest();
}
export function issueQuote(snapshot: QuoteSnapshot, customerId: string, secret: string, now = Date.now()) {
  const version = quoteVersion(snapshot);
  const expiresAt = now + QUOTE_TTL_MS;
  const payload = Buffer.from(JSON.stringify({ customerId, version, expiresAt })).toString('base64url');
  return { ...snapshot, version, expiresAt, token: `${payload}.${signature(payload, secret).toString('base64url')}` };
}

// A quote binds the customer, packs, quantities, prices, MRP, fees and coupon.
// Stateless tokens work across backend replicas; never accept client totals.
export function requireConfirmedQuote(token: unknown, snapshot: QuoteSnapshot, customerId: string, secret: string, now = Date.now()) {
  try {
    if (typeof token !== 'string' || token.length > 2048) throw new Error();
    const parts = token.split('.');
    if (parts.length !== 2) throw new Error();
    const [payload, mac] = parts;
    if (!payload || !mac) throw new Error();
    const actual = Buffer.from(mac, 'base64url');
    const expected = signature(payload, secret);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error();
    const saved = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Record<string, unknown>;
    if (saved.customerId !== customerId || typeof saved.expiresAt !== 'number' || saved.expiresAt <= now
      || saved.expiresAt > now + QUOTE_TTL_MS || saved.version !== quoteVersion(snapshot)) throw new Error();
  } catch {
    throw new AppError(409, 'QUOTE_CHANGED', 'Your bill has changed or expired. Review the updated bill before ordering.');
  }
}

export const MAX_TIP = 500;
// The rider tip in whole rupees (body.tip_amount), 0 when absent. The
// database caps it at MAX_TIP too (orders/trips.tip_amount).
export function parseTip(body: Record<string, unknown>): number {
  const value = body.tip_amount ?? 0;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_TIP) {
    throw new AppError(400, 'INVALID_TIP', `Choose a tip between ₹0 and ₹${MAX_TIP}.`);
  }
  return value;
}
