import { processFulfilmentRefund, type FulfilmentRefundJob } from '../fulfilment/refunds.js';
import { supabase } from '../db/supabase.js';
import { logger } from '../lib/logger.js';
import { RazorpayError, refundRequestKey } from './razorpayClient.js';
import { createOrAdoptRefund, isDefinitiveRejection, LEGACY_REFUND_NOTE, listRefunds, refundSource } from './refundPayment.js';

// Named so Sentry groups every rejected refund under one issue.
export class RefundRejectedError extends Error {
  constructor() { super('Order refund rejected by provider'); this.name = 'RefundRejectedError'; }
}

export interface OrderRefundJob {
  id: string;
  order_id: string;
  payment_id: string;
  target_paise: number;
  // Rotated by retry_order_refund after a provider-failed refund, so a retry
  // gets a fresh deterministic refund_id instead of re-adopting the failure.
  request_key: string;
  request_paise: number | null;
  provider_refund_id: string | null;
  lease_token: string;
  attempts: number;
}
async function save(job: OrderRefundJob, patch: Record<string, unknown>) {
  const { data, error } = await supabase.rpc('save_order_refund', { p_id: job.id, p_lease: job.lease_token, p_patch: patch });
  if (error)
    throw error;
  return data === true;
}
export async function processOrderRefund(job: OrderRefundJob): Promise<void> {
  let freshRequest = false;
  try {
    const source = await refundSource('order', job.order_id, job.payment_id);
    if (source.provider === 'legacy' || source.paymentId !== job.payment_id) {
      await save(job, { status: 'manual_required', last_error: LEGACY_REFUND_NOTE, release: true });
      return;
    }
    const refundId = refundRequestKey(job.request_key);
    const existing = await listRefunds(source.paymentId);
    const completed = existing.filter(r => r.status === 'completed').reduce((sum, r) => sum + r.amount, 0);
    const reserved = existing.filter(r => r.status !== 'failed').reduce((sum, r) => sum + r.amount, 0);
    let own = existing.find(r => r.requestKey === refundId);
    if (completed >= Number(job.target_paise)) {
      await save(job, { status: 'completed', provider_refund_id: job.provider_refund_id ?? own?.id ?? existing.find(r => r.status === 'completed')?.id, release: true });
      return;
    }
    if (own?.status === 'failed') {
      await save(job, { status: 'failed', provider_refund_id: own.id, last_error: 'Provider refund failed', release: true });
      return;
    }
    if (!own && (job.request_paise !== null || reserved < Number(job.target_paise))) {
      const amount = Number(job.request_paise ?? Number(job.target_paise) - reserved);
      if (!Number.isSafeInteger(amount) || amount <= 0)
        throw new Error('Invalid refund amount');
      // Freeze before provider call; lost responses retry the same id/body.
      if (!await save(job, { request_paise: amount }))
        return;
      freshRequest = job.request_paise === null;
      own = await createOrAdoptRefund(source.paymentId, refundId, amount, 'Gloceries order refund');
    }
    const finished = own?.status === 'completed' && completed + (existing.some(r => r.id === own!.id) ? 0 : own.amount) >= Number(job.target_paise);
    await save(job, { status: own?.status === 'failed' ? 'failed' : finished ? 'completed' : 'processing', provider_refund_id: own?.id ?? job.provider_refund_id,
      last_error: own?.status === 'failed' ? 'Provider refund failed' : null, release: true, next_attempt_at: new Date(Date.now() + 60000).toISOString() });
  }
  catch (error) {
    const rejected = freshRequest && isDefinitiveRejection(error);
    const provider = { refundJobId: job.id, providerStatus: error instanceof RazorpayError ? error.providerStatus : undefined,
      providerCode: error instanceof RazorpayError ? error.providerCode : undefined,
      providerReason: error instanceof RazorpayError ? error.providerReason : undefined };
    // A definitive rejection parks the job as 'failed' until someone presses
    // Retry on the admin Refunds page, so it must reach Sentry (error level
    // with an err), not sit as a warning nobody reads. A customer is owed
    // money until then.
    if (rejected) logger.error({ ...provider, err: new RefundRejectedError() }, 'Order refund rejected by provider: retry it from the admin Refunds page');
    else logger.warn(provider, 'Order refund reconciliation delayed');
    const reason = error instanceof RazorpayError && error.providerReason ? ` (${error.providerReason})` : '';
    await save(job, { status: rejected ? 'failed' : 'processing', last_error: rejected ? `Provider rejected the refund${reason}` : `Provider reconciliation delayed${reason}`, release: true,
      next_attempt_at: new Date(Date.now() + Math.min(900000, 15000 * 2 ** Math.min(job.attempts, 6))).toISOString() });
  }
}
export async function runOrderRefunds(): Promise<void> {
  const { data, error } = await supabase.rpc('claim_order_refunds');
  if (error)
    throw error;
  const jobs = data as Array<OrderRefundJob | FulfilmentRefundJob> ?? [];
  for (let index = 0; index < jobs.length; index += 5)
    await Promise.all(jobs.slice(index, index + 5).map(job => 'fulfilment_refund' in job ? processFulfilmentRefund(job) : processOrderRefund(job)));
}
