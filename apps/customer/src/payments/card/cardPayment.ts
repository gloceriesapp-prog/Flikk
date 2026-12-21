import { NativeEventEmitter, NativeModules, type EmitterSubscription } from 'react-native';
import type { RazorpayOrder, RazorpayPaymentResult } from '../../api/payments';
import { razorpayOptions, razorpayResult } from '../razorpayOptions';
import { digitsOnly, parseExpiry, type CardFields } from './cardValidation';

// Card payment through Razorpay's native Custom UI SDK. We collect the card on
// our own screen; Razorpay and the bank do everything else (network, 3-D
// Secure / OTP page, authorisation, capture). We never see or handle an OTP.
//
// The SDK's JS wrapper (react-native-customui/Razorpay.js open()) logs the
// whole payload, so the native module is called directly, as iosUpiCheckout.ts
// does. Card values go only into the native call: never logged, stored,
// put in navigation params or sent to our backend.

interface CustomNative { open(options: Record<string, unknown>): void }

// Leave enough time for the bank page: under this, send the customer to
// review the order instead of starting a payment that may land after the
// reservation expires (it would be refunded, not placed).
export const MIN_SECONDS_TO_PAY = 180;

export function secondsLeftToPay(order: Pick<RazorpayOrder, 'expiresAt'>, nowMs = Date.now()): number {
  const expires = Date.parse(order.expiresAt);
  return Number.isFinite(expires) ? Math.floor((expires - nowMs) / 1000) : 0;
}

// Installed builds from before the Custom UI SDK keep the standard sheet.
export function cardSdkAvailable(): boolean {
  const native = NativeModules.RazorpayCustomui as Partial<CustomNative> | undefined;
  return typeof native?.open === 'function' && !!NativeModules.RazorpayEventEmitterCustom;
}

// Contact and email come from the server (create-order `customer`, the
// signed-in account). Without them Razorpay's own sheet asks, so the caller
// falls back to it instead of sending made-up values.
export function canPayCardInApp(order: RazorpayOrder): boolean {
  return !!order.customer?.contact && !!order.customer.email && cardSdkAvailable();
}

// Field names from Razorpay's React Native Custom UI docs: method 'card' with
// a nested `card` object (number, name, expiry_month, expiry_year, cvv).
export function cardPaymentOptions(order: RazorpayOrder, card: CardFields, nowMs = Date.now()) {
  razorpayOptions(order, 'card', nowMs); // same server-order, amount, key and expiry checks
  const expiry = parseExpiry(card.expiry);
  if (!expiry || !order.customer?.contact || !order.customer.email) throw new Error('Card details could not be prepared. Choose another payment method.');
  return {
    key_id: order.keyId,
    order_id: order.providerOrderId,
    amount: order.amountPaise,
    currency: order.currency,
    email: order.customer.email,
    contact: order.customer.contact,
    description: 'Groceries and essentials',
    method: 'card',
    card: {
      number: digitsOnly(card.number),
      name: card.name.trim().toUpperCase(),
      expiry_month: String(expiry.month).padStart(2, '0'),
      expiry_year: String(expiry.year % 100).padStart(2, '0'),
      cvv: card.cvv,
    },
    timeout: Math.max(1, secondsLeftToPay(order, nowMs)),
  };
}

export class CardPaymentError extends Error {
  constructor(readonly reason: string | null, readonly cancelled: boolean) {
    super(cancelled ? 'Payment cancelled' : 'Payment failed');
    this.name = 'CardPaymentError';
  }
}

// Keep only Razorpay's machine reason (e.g. card_declined). Free-form error
// descriptions are dropped so nothing card-like can reach a message or log.
export function failureReason(data: unknown): { reason: string | null; cancelled: boolean } {
  const token = (value: unknown) => (typeof value === 'string' && /^[a-z_]{1,60}$/.test(value) ? value : null);
  let error: Record<string, unknown> | undefined;
  const raw = data && typeof data === 'object' ? data as Record<string, unknown> : {};
  if (raw.error && typeof raw.error === 'object') error = raw.error as Record<string, unknown>;
  else if (typeof raw.description === 'string') {
    try { const parsed = JSON.parse(raw.description) as { error?: Record<string, unknown> }; error = parsed.error; } catch { /* not JSON */ }
  }
  const reason = token(error?.reason);
  // Numeric SDK codes differ by platform; only the documented reason counts.
  const cancelled = reason === 'payment_cancelled';
  return { reason, cancelled };
}

// Card-related failures mean the typed card itself should be re-entered.
export function isCardRelatedFailure(reason: string | null): boolean {
  return !!reason && /card|cvv|expir|authentication/.test(reason);
}

export function payWithCard(order: RazorpayOrder, card: CardFields, signal?: AbortSignal): Promise<RazorpayPaymentResult> {
  const options = cardPaymentOptions(order, card);
  const native = NativeModules.RazorpayCustomui as CustomNative;
  const events = new NativeEventEmitter(NativeModules.RazorpayEventEmitterCustom);
  return new Promise((resolve, reject) => {
    const subscriptions: EmitterSubscription[] = [];
    const clean = () => { subscriptions.forEach(s => s.remove()); signal?.removeEventListener('abort', abort); };
    const abort = () => { clean(); reject(new CardPaymentError(null, true)); };
    signal?.addEventListener('abort', abort, { once: true });
    subscriptions.push(events.addListener('Razorpay::PAYMENT_SUCCESS', data => {
      clean();
      try { resolve(razorpayResult(data, order.providerOrderId)); } catch (error) { reject(error); }
    }));
    subscriptions.push(events.addListener('Razorpay::PAYMENT_ERROR', data => {
      clean();
      const { reason, cancelled } = failureReason(data);
      reject(new CardPaymentError(reason, cancelled));
    }));
    if (signal?.aborted) { abort(); return; }
    try { native.open(options); } catch { clean(); reject(new CardPaymentError(null, false)); }
  });
}
