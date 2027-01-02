import { supabase } from '../db/supabase.js';
import { ORDER_PUSH } from '../lib/pushNotifications.js';
import { formatDeliveryWindow } from '../lib/preorders.js';

type AlertKind = 'new' | 'store_open' | 'slot_reminder' | 'accept_reminder';
// kind/store_open/deliver_* come from claim_merchant_order_push (migration
// 20261208140000); absent on an older database, the alert rings as before.
type Job = { id: string; order_id: string; user_id: string; lease_token: string; attempts: number; ticket_id: string | null; token: string | null; amount: number;
  kind?: AlertKind; store_open?: boolean; deliver_from?: string | null; deliver_until?: string | null };
type Receipt = { status?: string; id?: string; details?: { error?: string } };
const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
async function finish(job: Job, outcome: string, ticket: string | null = null, error: string | null = null) {
  const { error: saveError } = await supabase.rpc('finish_merchant_order_push', {
    p_id: job.id, p_lease: job.lease_token, p_outcome: outcome,
    p_ticket: ticket, p_token: job.token, p_error: error,
  });
  if (saveError) throw saveError;
}
async function claim(receipts: boolean): Promise<Job[]> {
  const { data, error } = await supabase.rpc('claim_merchant_order_push', { p_receipts: receipts, p_limit: 50 });
  if (error) throw error;
  return (data ?? []) as Job[];
}

// What the store hears. A scheduled order arriving while the shop is closed
// is a quiet note ('default' channel, no ring); it rings ('orders' channel)
// when the shop opens. Accepted scheduled orders get a "pack it" reminder.
export function merchantAlert(job: Pick<Job, 'kind' | 'store_open' | 'deliver_from' | 'deliver_until'>) {
  const slot = job.deliver_from && job.deliver_until ? formatDeliveryWindow(job.deliver_from, job.deliver_until) : null;
  const loud = { sound: 'default', ...ORDER_PUSH };
  if (job.kind === 'slot_reminder') {
    return { title: 'Pack scheduled order', body: slot ? `Delivery ${slot}. Pack it now so the rider can pick it up.` : 'A scheduled order is due soon. Pack it now.', ...loud };
  }
  if (job.kind === 'accept_reminder') {
    return { title: 'Order still waiting', body: 'Nobody has accepted this order yet. Open Partner now before its response deadline.', ...loud };
  }
  if (job.kind === 'store_open') {
    return { title: 'Scheduled order waiting', body: slot ? `Accept it now for delivery ${slot}.` : 'Accept the scheduled order now.', ...loud };
  }
  if (slot && job.store_open === false) {
    return { title: 'Scheduled order received', body: `For delivery ${slot}. You can accept it when your shop opens.`, channelId: 'default', priority: 'normal' as const };
  }
  return slot ? { title: 'New scheduled order', body: `For delivery ${slot}. Open Gloceries Partner to accept.`, ...loud }
    : { title: 'New order received', body: 'Open Gloceries Partner to review the new order.', ...loud };
}

// Ring until answered: a partner build that loops an alarm for new orders
// (users.push_rings, apps/partner features/order-ring) gets a data-only push
// its background task turns into the ring, so the app runs even when closed.
// Only alerts that ring today loop (new order, shop opened); the quiet note and
// the pack reminder stay ordinary. No 'title' key in data: Expo would show it.
// ttl: a ring delivered after the accept window would be for a dead order.
export function merchantMessage(job: Pick<Job, 'id' | 'order_id' | 'token' | 'kind' | 'store_open' | 'deliver_from' | 'deliver_until'>, rings: boolean) {
  const alert = merchantAlert(job);
  const data = { type: 'new_order', orderId: job.order_id, notificationId: job.id };
  if (rings && alert.channelId === 'orders' && job.kind !== 'slot_reminder') {
    return { to: job.token, priority: 'high' as const, ttl: 600, data: { ...data, type: 'order_ring', ringTitle: alert.title, ringBody: alert.body } };
  }
  return { to: job.token, ...alert, data };
}

// A failed read (e.g. before the push_rings migration) sends normal alerts.
async function ringingUsers(userIds: string[]): Promise<Set<string>> {
  if (!userIds.length) return new Set();
  const { data, error } = await supabase.from('users').select('id').in('id', userIds).eq('push_rings', true);
  return new Set(error ? [] : (data ?? []).map(row => (row as { id: string }).id));
}

// Expo has no idempotency key. Persist accepted tickets immediately; once a
// ticket exists, retries only inspect its receipt and never blindly resend it.
// A process crash after Expo accepted but before persistence can still duplicate
// an OS alert; the stable notification ID lets the app deduplicate that event.
export async function runMerchantOrderNotifications(shouldStop: () => boolean = () => false) {
  const jobs = await claim(false);
  const rings = await ringingUsers([...new Set(jobs.filter(job => job.token).map(job => job.user_id))]);
  for (let start = 0; start < jobs.length && !shouldStop(); start += 5) {
    await Promise.all(jobs.slice(start, start + 5).map(async job => {
      if (!job.token) return finish(job, 'retry', null, 'No registered device yet');
      let ticket: Receipt | undefined;
      try {
        const response = await fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST', headers, signal: AbortSignal.timeout(15000),
          body: JSON.stringify([merchantMessage(job, rings.has(job.user_id))]),
        });
        if (!response.ok) throw new Error('Push provider unavailable');
        const result = await response.json() as { data?: Receipt[] };
        if (!Array.isArray(result.data) || result.data.length !== 1) throw new Error('Invalid push response');
        ticket = result.data[0];
      } catch {
        return finish(job, 'retry', null, 'Push provider unavailable or invalid response');
      }
      // Keep persistence outside the fetch catch: a database failure must leave
      // the lease intact rather than falsely recording an ordinary provider retry.
      if (ticket?.status === 'ok' && ticket.id) return finish(job, 'ticket', ticket.id);
      if (ticket?.details?.error === 'DeviceNotRegistered') return finish(job, 'dead');
      return finish(job, 'retry', null, `Push rejected: ${ticket?.details?.error ?? 'unknown'}`);
    }));
  }
  return { more: jobs.length === 50 && !shouldStop() };
}

export async function runMerchantOrderReceipts() {
  const jobs = await claim(true);
  if (!jobs.length) return { more: false };
  let receipts: Record<string, Receipt> = {};
  try {
    const response = await fetch('https://exp.host/--/api/v2/push/getReceipts', {
      method: 'POST', headers, signal: AbortSignal.timeout(15000),
      body: JSON.stringify({ ids: jobs.map(job => job.ticket_id) }),
    });
    if (!response.ok) throw new Error('Receipt provider unavailable');
    const result = await response.json() as { data?: Record<string, Receipt> };
    receipts = result.data ?? {};
  } catch { /* Preserve accepted tickets; a missing receipt is not a send failure. */ }
  for (const job of jobs) {
    const receipt = job.ticket_id ? receipts[job.ticket_id] : undefined;
    if (receipt?.status === 'ok') await finish(job, 'confirmed');
    else if (receipt?.details?.error === 'DeviceNotRegistered') await finish(job, 'dead');
    else if (receipt?.status === 'error') await finish(job, 'failed', null, `Receipt failed: ${receipt.details?.error ?? 'unknown'}`);
    else await finish(job, 'receipt_pending', null, 'Receipt unavailable');
  }
  return { more: jobs.length === 50 };
}

// Unanswered orders with 5 minutes of the accept window left get one more
// alert (migration 20261222090000). Before that migration the function does
// not exist yet; skip quietly instead of failing every poll.
export async function enqueueAcceptReminders() {
  const { data, error } = await supabase.rpc('enqueue_accept_reminders', { p_limit: 100 });
  if (error?.code === 'PGRST202') return { more: false };
  if (error) throw error;
  return { more: data === 100 };
}

// Accepted scheduled orders due within the hour get a reminder alert.
export async function enqueueSlotReminders() {
  const { data, error } = await supabase.rpc('enqueue_slot_reminders', { p_limit: 100 });
  if (error) throw error;
  return { more: data === 100 };
}
