// What the shopper picked on /payment, and what Razorpay is told for it. Pure.
import type { PaymentOrder } from '../types';
import { razorpayOptions } from '../checkout/razorpayOptions';

export const UPI_APPS = [
  { id: 'gpay', name: 'Google Pay' },
  { id: 'phonepe', name: 'PhonePe' },
  { id: 'paytm', name: 'Paytm' },
  { id: 'cred', name: 'CRED' },
  { id: 'bhim', name: 'BHIM' },
] as const;
export type UpiApp = (typeof UPI_APPS)[number]['id'];

export type PayChoice =
  | { kind: 'cod' }
  | { kind: 'card' }
  | { kind: 'upi_qr' }
  /** Razorpay's test UPI IDs, standing in for a scan. Test keys only. */
  | { kind: 'upi_test'; outcome: 'success' | 'failure' }
  | { kind: 'upi'; app: UpiApp }
  | { kind: 'netbanking'; bank: string; name: string }
  | { kind: 'wallet'; wallet: string; name: string };

/** Paid from our own page, without Razorpay's window. */
export type CustomChoice = Extract<PayChoice, { kind: 'upi' | 'upi_qr' | 'upi_test' | 'netbanking' | 'wallet' }>;

export const isCustom = (choice: PayChoice): choice is CustomChoice =>
  choice.kind !== 'cod' && choice.kind !== 'card';

export function choiceName(choice: PayChoice): string {
  if (choice.kind === 'cod') return 'Cash on delivery';
  if (choice.kind === 'card') return 'Card';
  if (choice.kind === 'upi_qr' || choice.kind === 'upi_test') return 'UPI QR';
  if (choice.kind === 'upi') return UPI_APPS.find((app) => app.id === choice.app)!.name;
  return choice.name;
}

/** Amount and order id come from the server's session, checked before use. */
export function customPayment(
  order: PaymentOrder,
  choice: CustomChoice,
  email: string,
  contact: string,
  nowMs = Date.now(),
  /** Razorpay hands the code to this page (needs their approval) instead of its own window. */
  inlineQr = false,
) {
  const { order_id, amount, currency } = razorpayOptions(order, email, contact, nowMs);
  const base = { order_id, amount, currency, contact, ...(email ? { email } : {}) };
  if (choice.kind === 'upi_test') {
    if (!isTestOrder(order)) throw new Error('Test payments are not available here.');
    return { data: { ...base, method: 'upi', vpa: `${choice.outcome}@razorpay` } };
  }
  if (choice.kind === 'upi_qr') {
    // The code must die before the stock reservation does (Razorpay: 1-10 min).
    const minutes = Math.min(5, Math.floor((Date.parse(order.expiresAt) - nowMs) / 60000));
    if (minutes < 1) throw new Error('This checkout is about to expire. Review your saved order.');
    if (inlineQr) return { data: { ...base, method: 'upi' } };
    return { data: { ...base, method: 'upi', upi: { qr: true, timeout: minutes } } };
  }
  if (choice.kind === 'upi') return { data: { ...base, method: 'upi' }, app: choice.app };
  if (choice.kind === 'netbanking')
    return { data: { ...base, method: 'netbanking', bank: choice.bank } };
  return { data: { ...base, method: 'wallet', wallet: choice.wallet } };
}

/** The apps Razorpay found on this phone; its reply is a list or a map. */
export function installedApps(found: unknown): UpiApp[] {
  const ids = Array.isArray(found)
    ? found
    : found && typeof found === 'object'
      ? Object.entries(found).flatMap(([id, ok]) => (ok ? [id] : []))
      : [];
  return UPI_APPS.map((app) => app.id).filter((id) => ids.includes(id));
}

export const payKey = (choice: PayChoice) =>
  choice.kind === 'upi' ? `upi:${choice.app}`
    : choice.kind === 'netbanking' ? `netbanking:${choice.bank}`
      : choice.kind === 'wallet' ? `wallet:${choice.wallet}`
        : choice.kind;

/** A receipt address is optional, but a typed one has to be usable (same rule as the server). */
export const validEmail = (value: string) =>
  value.trim().length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export interface UpiQr { url: string; expiresAt: number }

/**
 * Razorpay's QR event. Only its own UPI payment link for exactly this bill is
 * ever drawn: a wrong scheme, amount or currency is refused.
 */
export function readUpiQr(value: unknown, amountPaise: number): UpiQr | 'expired' | null {
  const event = (value ?? {}) as { status?: unknown; qr_url?: unknown; expires_on?: unknown };
  if (event.status === 'expired') return 'expired';
  if (typeof event.qr_url !== 'string' || !event.qr_url.startsWith('upi://pay?')) return null;
  const params = new URLSearchParams(event.qr_url.slice('upi://pay?'.length));
  const amount = params.get('am'), currency = params.get('cu');
  if (amount && Math.round(Number(amount) * 100) !== amountPaise) return null;
  if (currency && currency !== 'INR') return null;
  const expiresAt = Number(event.expires_on);
  return Number.isFinite(expiresAt) ? { url: event.qr_url, expiresAt } : null;
}

/** Both the server's environment and the key must say test. */
export const isTestOrder = (order: { keyId: string; environment: string }) =>
  order.environment === 'sandbox' && order.keyId.startsWith('rzp_test_');
