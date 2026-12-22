import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';
import { getProviderPayment, type RazorpayPayment } from './razorpayClient.js';

export async function recordCapture(payment: RazorpayPayment, source: 'webhook' | 'ledger') {
  if (!/^pay_[A-Za-z0-9]+$/.test(payment.id) || (payment.order_id && !/^order_[A-Za-z0-9]+$/.test(payment.order_id))
    || payment.captured !== true || payment.status !== 'captured' || !/^[A-Z]{3}$/.test(payment.currency)
    || !Number.isSafeInteger(payment.amount) || payment.amount <= 0) throw new AppError(409, 'PAYMENT_REVIEW_REQUIRED', 'Capture evidence is invalid.');
  const { error } = await supabase.from('payment_capture_inbox').upsert({ payment_id: payment.id,
    provider_order_id: payment.order_id || null, amount_paise: payment.amount, currency: payment.currency,
    source, state: 'unmatched', reason: 'checkout_missing' }, { onConflict: 'payment_id', ignoreDuplicates: true });
  if (error) throw error; // Do not acknowledge a webhook whose evidence was not persisted.
}
export async function recordUnmatchedCapture(paymentId: string, orderId: string) {
  const payment = await getProviderPayment(paymentId);
  if (payment.id !== paymentId || payment.order_id !== orderId) throw new AppError(409, 'PAYMENT_REVIEW_REQUIRED', 'Capture evidence does not match.');
  await recordCapture(payment, 'webhook');
}
export async function updateCapture(paymentId: string, state: 'review' | 'matched', reason: string, target?: { orderId?: string; tripId?: string }) {
  const { error } = await supabase.from('payment_capture_inbox').update({ state, reason, updated_at: new Date().toISOString(),
    ...(target ? { target_kind: target.tripId ? 'trip' : 'order', target_id: target.tripId ?? target.orderId } : {}) })
    .eq('payment_id', paymentId).neq('state', 'resolved');
  if (error) throw error;
}
