import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';
import { metrics } from '../observability/metrics.js';
import { listProviderPayments, getProviderOrder, paymentsConfigured } from './razorpayClient.js';
import { recordCapture, saveCaptureDetails, updateCapture } from './captureInbox.js';
import { resolveCheckoutTarget } from './webhook.js';
import { paymentTarget, recoverProviderOrder } from './recovery.js';
import { validateCapturedPayment } from './validateCapturedPayment.js';
import { settleCheckoutPayment } from './settleCheckoutPayment.js';

type LedgerPage = { from: number; to: number; offset: number; token: string };
export async function runPaymentReconciliation(_date = new Date(), guard: () => Promise<void> = async () => {}) {
  if (!paymentsConfigured) return;
  // A bounded pass checkpoints every complete page. Crashes retry the same
  // provider window; SQL settlement and inbox keys make retries idempotent.
  for (let pageNumber = 0; pageNumber < 5; pageNumber++) {
    await guard();
    const { data, error } = await supabase.rpc('claim_payment_ledger_page');
    if (error) throw error;
    if (!data) return;
    const page = data as LedgerPage;
    const payments = await listProviderPayments(page.from, page.to, page.offset);
    for (const payment of payments) {
      await guard();
      const renewed = await supabase.rpc('renew_payment_ledger_page', { p_token: page.token });
      if (renewed.error || renewed.data !== true) throw new Error('Payment ledger lease lost');
      // A fully refunded payment is no longer 'captured' but its totals changed.
      if (payment.status === 'refunded' && payment.captured === true) await saveCaptureDetails(payment);
      if (payment.status !== 'captured' || payment.captured !== true) continue;
      await recordCapture(payment, 'ledger');
      if (payment.currency !== 'INR') { await updateCapture(payment.id, 'review', 'capture_mismatch'); continue; }
      if (!payment.order_id) continue; // Operator sees unmatched evidence; never invent an order.
      try {
        const providerOrder = await getProviderOrder(payment.order_id);
        const target = await resolveCheckoutTarget(payment.order_id, providerOrder?.notes);
        if (!target) continue;
        const parsed = paymentTarget(target);
        const local = await supabase.from(parsed.table).select('total').eq('id', parsed.id).maybeSingle();
        if (local.error) throw local.error;
        if (!local.data) continue;
        const recovered = await recoverProviderOrder(parsed, Number(local.data.total));
        if (recovered?.id !== payment.order_id) throw new AppError(409, 'PAYMENT_REVIEW_REQUIRED', 'Provider order mismatch');
        const paise = await validateCapturedPayment(target, payment.id, payment.order_id);
        const accepted = await settleCheckoutPayment(target, payment.id, paise, 'INR', payment.order_id);
        const current = await supabase.from(parsed.table).select('provider_payment_id').eq('id', parsed.id).single();
        if (current.error) throw current.error;
        const conflicting = current.data.provider_payment_id && current.data.provider_payment_id !== payment.id;
        await updateCapture(payment.id, conflicting ? 'review' : 'matched', conflicting ? 'extra_capture' : accepted ? 'capture_accepted' : 'late_capture_refunding', target);
      } catch (error) {
        if (!(error instanceof AppError) || !['PAYMENT_MISMATCH', 'PAYMENT_REVIEW_REQUIRED', 'ORDER_NOT_FOUND', 'INVALID_PAYMENT_REQUEST'].includes(error.code)) throw error;
        await updateCapture(payment.id, 'review', 'capture_mismatch');
      }
    }
    await guard();
    const finished = await supabase.rpc('finish_payment_ledger_page', { p_token: page.token, p_offset: page.offset, p_count: payments.length });
    if (finished.error || finished.data !== true) throw new Error('Payment ledger checkpoint lost');
    metrics.gauge('flikk_payment_ledger_last_success_timestamp_seconds', Date.now() / 1000);
    if (payments.length < 100) return;
  }
}
