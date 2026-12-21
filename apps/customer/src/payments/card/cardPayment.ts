import { DeviceEventEmitter, NativeEventEmitter, NativeModules, Platform, type EmitterSubscription } from 'react-native';
import type { RazorpayOrder, RazorpayPaymentResult } from '../../api/payments';
import { razorpayOptions, razorpayResult } from '../razorpayOptions';
import { digitsOnly, parseExpiry, type CardFields } from './cardValidation';
import { scrubCardNumbers } from '../../observability/sanitize';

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
// iOS sends SDK events through its own RazorpayEventEmitterCustom module;
// Android sends them through React Native's DeviceEventEmitter.
export function cardSdkAvailable(): boolean {
  const native = NativeModules.RazorpayCustomui as Partial<CustomNative> | undefined;
  return typeof native?.open === 'function' && (Platform.OS !== 'ios' || !!NativeModules.RazorpayEventEmitterCustom);
}
function sdkEvents(): { addListener: (event: string, listener: (data: unknown) => void) => EmitterSubscription } {
  return Platform.OS === 'ios' ? new NativeEventEmitter(NativeModules.RazorpayEventEmitterCustom) : DeviceEventEmitter;
}

// Contact comes from the server (create-order `customer`, the signed-in
// account). Email is optional on our Razorpay account, so it is sent only
// when the customer has one saved; nothing is ever made up.
export function canPayCardInApp(order: RazorpayOrder): boolean {
  return !!order.customer?.contact && cardSdkAvailable();
}

// Field names from Razorpay's React Native Custom UI docs: method 'card' with
// a nested `card` object (number, name, expiry_month, expiry_year, cvv).
export function cardPaymentOptions(order: RazorpayOrder, card: CardFields, nowMs = Date.now()) {
  razorpayOptions(order, 'card', nowMs); // same server-order, amount, key and expiry checks
  const expiry = parseExpiry(card.expiry);
  if (!expiry || !order.customer?.contact) throw new Error('Card details could not be prepared. Choose another payment method.');
  return {
    key_id: order.keyId,
    order_id: order.providerOrderId,
    amount: order.amountPaise,
    currency: order.currency,
    ...(order.customer.email ? { email: order.customer.email } : {}),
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
  // detail: Razorpay's own customer-facing description, card-like digit runs
  // removed. Shown under "Payment failed" so a refusal is understandable.
  constructor(readonly reason: string | null, readonly cancelled: boolean, readonly detail: string | null = null) {
    super(cancelled ? 'Payment cancelled' : 'Payment failed');
    this.name = 'CardPaymentError';
  }
}

// Keep only Razorpay's machine reason (e.g. card_declined). Free-form error
// descriptions are dropped so nothing card-like can reach a message or log.
export function failureReason(data: unknown): { reason: string | null; cancelled: boolean; detail: string | null } {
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
  const text = typeof error?.description === 'string' ? error.description : typeof raw.description === 'string' && !raw.description.trim().startsWith('{') ? raw.description : '';
  const detail = scrubCardNumbers(text).replace(/\s+/g, ' ').trim().slice(0, 160) || null;
  return { reason, cancelled, detail };
}

// Card-related failures mean the typed card itself should be re-entered.
export function isCardRelatedFailure(reason: string | null): boolean {
  return !!reason && /card|cvv|expir|authentication/.test(reason);
}

export function payWithCard(order: RazorpayOrder, card: CardFields, signal?: AbortSignal): Promise<RazorpayPaymentResult> {
  let options: ReturnType<typeof cardPaymentOptions>;
  try { options = cardPaymentOptions(order, card); }
  catch (error) { return Promise.reject(new CardPaymentError(null, false, error instanceof Error ? error.message : null)); }
  const native = NativeModules.RazorpayCustomui as CustomNative;
  const events = sdkEvents();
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
      const { reason, cancelled, detail } = failureReason(data);
      // Development builds only: the refusal's code and scrubbed text.
      if (__DEV__) console.warn('[card] Razorpay error', { code: (data as { code?: unknown } | null)?.code, reason, detail });
      reject(new CardPaymentError(reason, cancelled, detail));
    }));
    if (signal?.aborted) { abort(); return; }
    try { native.open(options); } catch { clean(); reject(new CardPaymentError(null, false, 'The secure payment window could not open. Try again.')); }
  });
}
