// "Payout sent" push to a store's owner and staff, from the outbox the
// database fills when a payout is recorded (migration 20261205130000).
// Amount and the UTR's last 4 only; tapping opens Payouts in the partner app,
// where the full UTR and the payment screenshot are.
import { supabase } from '../db/supabase.js';

type Job = { id: string; payout_id: string; lease_token: string; attempts: number; token: string | null; amount_paise: number; utr_last4: string };

export function payoutPushMessage(job: Pick<Job, 'amount_paise' | 'utr_last4' | 'payout_id' | 'id'>, token: string) {
  const rupees = (Number(job.amount_paise) / 100).toLocaleString('en-IN', { minimumFractionDigits: Number(job.amount_paise) % 100 ? 2 : 0 });
  return {
    to: token, sound: 'default', title: 'Payout sent',
    body: `₹${rupees} has been sent to your account (UTR ending ${job.utr_last4}). Tap to see the payment screenshot.`,
    data: { type: 'store_payout', payoutId: job.payout_id, notificationId: job.id },
  };
}

async function finish(job: Job, outcome: 'sent' | 'retry' | 'failed', error: string | null = null) {
  const { error: saveError } = await supabase.rpc('finish_store_payout_push', { p_id: job.id, p_lease: job.lease_token, p_outcome: outcome, p_error: error });
  if (saveError) throw saveError;
}

export async function runStorePayoutPush(shouldStop: () => boolean = () => false): Promise<{ more: boolean }> {
  const { data, error } = await supabase.rpc('claim_store_payout_push', { p_limit: 20 });
  if (error) throw error;
  const jobs = (data ?? []) as Job[];
  for (const job of jobs) {
    if (shouldStop()) break;
    if (!job.token) { await finish(job, 'retry', 'No registered device yet'); continue; }
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, signal: AbortSignal.timeout(15000),
        body: JSON.stringify([payoutPushMessage(job, job.token)]),
      });
      if (!response.ok) throw new Error('Push provider unavailable');
      const result = await response.json() as { data?: { status?: string; details?: { error?: string } }[] };
      const ticket = result.data?.[0];
      if (ticket?.status === 'ok') await finish(job, 'sent');
      // A dead token will never work: stop instead of retrying it.
      else if (ticket?.details?.error === 'DeviceNotRegistered') await finish(job, 'failed', 'DeviceNotRegistered');
      else await finish(job, 'retry', ticket?.details?.error ?? 'Push rejected');
    } catch {
      await finish(job, 'retry', 'Push provider unavailable or invalid response');
    }
  }
  return { more: jobs.length === 20 && !shouldStop() };
}
