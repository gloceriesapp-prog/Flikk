import { supabase } from '../db/supabase.js';
import { refundRequestKey } from '../payments/razorpayClient.js';
import { createOrAdoptRefund, isDefinitiveRejection, listRefunds, refundSource, type ProviderRefund } from '../payments/refundPayment.js';

export interface FulfilmentRefundJob {
  fulfilment_refund: true; id: string; order_id: string; scope_kind: 'order' | 'trip'; scope_id: string;
  payment_id: string; captured_paise: number; amount_paise: number; request_key: string;
  request_paise: number | null; lease_token: string;
}
interface Dependencies {
  source: typeof refundSource;
  list: typeof listRefunds;
  create: typeof createOrAdoptRefund;
  save: (job: FulfilmentRefundJob, patch: Record<string, unknown>) => Promise<boolean>;
}
async function save(job: FulfilmentRefundJob, patch: Record<string, unknown>) {
  const { data, error } = await supabase.rpc('save_fulfilment_refund', { p_id: job.id, p_lease: job.lease_token, p_patch: patch });
  if (error) throw error;
  return data === true;
}
const defaults: Dependencies = { source: refundSource, list: listRefunds, create: createOrAdoptRefund, save };

class RefundAllocationError extends Error {}

// Other legs' refunds consume payment capacity but never prove this attempt
// paid its own debt. Only our exact persisted key/amount can complete it.
export function attemptProgress(refunds: ProviderRefund[], key: string, amount: number, captured: number) {
  if (![amount, captured].every(Number.isSafeInteger) || amount <= 0 || amount > captured) throw new RefundAllocationError('Invalid refund amount');
  const matches = refunds.filter(refund => refund.requestKey === key);
  if (matches.length > 1) throw new RefundAllocationError('Duplicate provider request attribution');
  const own = matches[0];
  if (own && own.amount !== amount) throw new RefundAllocationError('Refund attempt mismatch');
  const reserved = refunds.filter(refund => refund.status !== 'failed').reduce((sum, refund) => sum + refund.amount, 0);
  return { own, canCreate: !own && reserved + amount <= captured };
}
export async function processFulfilmentRefund(job: FulfilmentRefundJob, dependencies: Dependencies = defaults): Promise<void> {
  const d = dependencies;
  let freshRequest = false;
  try {
    const source = await d.source(job.scope_kind, job.scope_id, job.payment_id);
    if (source.provider !== 'razorpay' || source.paymentId !== job.payment_id) {
      await d.save(job, { status: 'manual_required', last_error: 'Original payment requires review', release: true }); return;
    }
    const key = refundRequestKey(job.request_key);
    const { own, canCreate } = attemptProgress(await d.list(job.payment_id), key, Number(job.amount_paise), Number(job.captured_paise));
    let refund = own;
    if (!refund) {
      if (!canCreate) { await d.save(job, { status: 'manual_required', last_error: 'Payment refund allocation requires review', release: true }); return; }
      if (!await d.save(job, { request_paise: Number(job.amount_paise) })) return;
      freshRequest = job.request_paise === null;
      refund = await d.create(job.payment_id, key, Number(job.amount_paise), 'Gloceries unavailable item refund');
    }
    await d.save(job, { status: refund.status, provider_refund_id: refund.id, release: true,
      last_error: refund.status === 'failed' ? 'Provider refund failed' : null,
      next_attempt_at: new Date(Date.now() + 60000).toISOString() });
  } catch (error) {
    const rejected = freshRequest && isDefinitiveRejection(error);
    await d.save(job, { status: error instanceof RefundAllocationError ? 'manual_required' : rejected ? 'failed' : 'processing',
      last_error: error instanceof RefundAllocationError ? 'Payment refund allocation requires review' : rejected ? 'Provider refund rejected' : 'Refund reconciliation delayed',
      release: true, next_attempt_at: new Date(Date.now() + 60000).toISOString() });
  }
}
