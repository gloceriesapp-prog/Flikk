import type { PaymentOrder } from '../types';

export interface PaymentResult {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

/**
 * What Razorpay Checkout is opened with. Mirrors the customer app's rules
 * (apps/customer/src/payments/razorpayOptions.ts): the server's session is
 * checked first, and the window closes when the stock reservation runs out so
 * nobody pays for items that were already released.
 */
export function razorpayOptions(order: PaymentOrder, email: string, contact: string, nowMs = Date.now()) {
  const expires = Date.parse(order.expiresAt);
  if (
    !/^order_[A-Za-z0-9]+$/.test(order.providerOrderId) ||
    !/^rzp_(live|test)_[A-Za-z0-9]+$/.test(order.keyId) ||
    order.currency !== 'INR' ||
    !Number.isSafeInteger(order.amountPaise) ||
    order.amountPaise <= 0 ||
    (order.keyId.startsWith('rzp_live_') ? 'production' : 'sandbox') !== order.environment
  )
    throw new Error('Payment details could not be verified. Check your saved order before paying.');
  if (!Number.isFinite(expires) || expires <= nowMs)
    throw new Error('This checkout has expired. Review your saved order.');
  return {
    key: order.keyId,
    order_id: order.providerOrderId,
    amount: order.amountPaise,
    currency: order.currency,
    name: 'Gloceries',
    description: 'Your grocery order',
    prefill: { ...(email ? { email } : {}), contact },
    theme: { color: '#F81947' },
    timeout: Math.max(1, Math.floor((expires - nowMs) / 1000)),
  };
}

/** Forwarded to the server as evidence only; the server verifies the signature. */
export function razorpayResult(value: unknown, providerOrderId: string): PaymentResult {
  const data = value as Partial<PaymentResult> | null;
  if (
    !data ||
    data.razorpay_order_id !== providerOrderId ||
    !/^pay_[A-Za-z0-9]+$/.test(data.razorpay_payment_id ?? '') ||
    !/^[a-fA-F0-9]{64}$/.test(data.razorpay_signature ?? '')
  )
    throw new Error('The payment result needs checking. Open your saved order to confirm its status.');
  return {
    razorpay_order_id: data.razorpay_order_id,
    razorpay_payment_id: data.razorpay_payment_id!,
    razorpay_signature: data.razorpay_signature!,
  };
}
