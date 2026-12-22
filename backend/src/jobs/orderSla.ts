import { supabase } from '../db/supabase.js';
import { logger } from '../lib/logger.js';
import { metrics } from '../observability/metrics.js';
import { createNotification } from '../lib/notifications.js';
import { embeddedPushToken, ORDER_PUSH, riderAssignmentPush, sendPushNotification } from '../lib/pushNotifications.js';
import { triggerDispatch } from '../lib/riderDispatch.js';
import { storePushRecipients } from '../stores/pushRecipients.js';

// Delivery SLA (migration 20261213090000). run_order_sla does every state
// change in one transaction: customer prompt rows, re-offers, cancels (enforce
// mode) or would-cancel records (alert_only), overdue alerts. The customer's
// messages are customer_notifications rows, sent by the customerNotifications
// worker. This job only tells the store and rider, re-offers released orders
// to nearby riders, and logs/counts for admin. Logs carry order numbers and
// ids only, never customer phone or address.
export const ORDER_SLA_BATCH = 50;

export type SlaCancelReason = 'no_rider' | 'rider_no_pickup' | 'store_not_packed' | 'delivery_timeout' | 'customer_cancel_delay';

export interface SlaCancelled {
  order_id: string; order_number: string | null; trip_id: string | null; store_id: string;
  rider_id: string | null; reason: SlaCancelReason; store_paid: boolean;
}
interface SlaOrder { order_id: string; order_number: string | null; store_id: string; trip_id?: string | null }
export interface OrderSlaPass {
  mode: 'alert_only' | 'enforce';
  prompted: SlaOrder[];
  reassigned: (SlaOrder & { previous_rider_id: string })[];
  would_cancel: (SlaOrder & { stage: number; reason: SlaCancelReason; minutes_late: number })[];
  cancelled: SlaCancelled[];
  overdue: (SlaOrder & { rider_id: string | null; minutes_late: number })[];
}

const REASON_TEXT: Record<SlaCancelReason, string> = {
  no_rider: 'no rider was available in time',
  rider_no_pickup: 'the rider did not pick it up in time',
  store_not_packed: 'it was not packed in time',
  delivery_timeout: 'it could not be delivered in time',
  customer_cancel_delay: 'the customer cancelled after a delay',
};

const label = (o: { order_id: string; order_number: string | null }) => o.order_number ?? o.order_id.slice(0, 6).toUpperCase();

export function storeCancelMessage(c: Pick<SlaCancelled, 'order_id' | 'order_number' | 'reason' | 'store_paid'>) {
  return {
    title: `Order #${label(c)} cancelled`,
    body: `Order #${label(c)} was cancelled: ${REASON_TEXT[c.reason]}. Don't hand it over. `
      + (c.store_paid ? "You'll still be paid for this order." : "This order won't be paid."),
  };
}
export function riderCancelMessage(c: Pick<SlaCancelled, 'order_id' | 'order_number'>) {
  return { title: 'Order cancelled', body: `Order #${label(c)} is cancelled. Don't pick it up.` };
}

async function riderToken(riderId: string) {
  const { data } = await supabase.from('users').select('expo_push_token').eq('id', riderId).maybeSingle();
  return data?.expo_push_token as string | null | undefined;
}

// Best-effort, like every push here: the cancel already committed.
export async function notifySlaCancelled(cancelled: SlaCancelled[]) {
  await Promise.all(cancelled.map(async (c) => {
    try {
      const { data: store } = await supabase.from('stores').select('users!owner_user_id(expo_push_token)').eq('id', c.store_id).maybeSingle();
      const msg = storeCancelMessage(c);
      const tokens = await storePushRecipients(c.store_id, embeddedPushToken(store?.users));
      await Promise.all(tokens.map(t => sendPushNotification(t, msg.title, msg.body, { ...ORDER_PUSH, data: { type: 'order_cancelled', orderId: c.order_id } })));
      if (c.rider_id) {
        const r = riderCancelMessage(c);
        await sendPushNotification(await riderToken(c.rider_id), r.title, r.body, riderAssignmentPush(c.order_id));
        void createNotification({ userId: c.rider_id, title: r.title, body: r.body, orderId: c.order_id });
      }
    } catch (err) {
      logger.warn({ err, orderId: c.order_id }, 'SLA cancel notification failed');
    }
  }));
}

export async function runOrderSlaPass(): Promise<OrderSlaPass> {
  const { data, error } = await supabase.rpc('run_order_sla', { p_limit: ORDER_SLA_BATCH });
  if (error) throw error;
  if (!data || !Array.isArray(data.cancelled) || !Array.isArray(data.would_cancel)) throw new Error('Invalid order SLA pass');
  const pass = data as OrderSlaPass;

  metrics.increment('flikk_order_sla_prompted_total', {}, pass.prompted.length);
  metrics.increment('flikk_order_sla_reassigned_total', {}, pass.reassigned.length);
  metrics.increment('flikk_order_sla_cancelled_total', {}, pass.cancelled.length);
  metrics.increment('flikk_order_sla_would_cancel_total', {}, pass.would_cancel.length);
  metrics.increment('flikk_order_sla_overdue_total', {}, pass.overdue.length);

  for (const o of pass.would_cancel) {
    logger.warn({ order: label(o), orderId: o.order_id, stage: o.stage, reason: o.reason, minutesLate: o.minutes_late }, 'SLA alert-only: would cancel order');
  }
  for (const o of pass.overdue) {
    // Admin bell counts these (admin_attention_counts); this is the log line.
    logger.error({ order: label(o), orderId: o.order_id, storeId: o.store_id, riderId: o.rider_id, minutesLate: o.minutes_late },
      'Order picked up but overdue: call the rider');
  }
  for (const o of pass.prompted) logger.info({ order: label(o), orderId: o.order_id }, 'SLA: customer told order is delayed');
  if (pass.cancelled.length) {
    logger.warn({ cancelled: pass.cancelled.map(c => ({ order: label(c), orderId: c.order_id, reason: c.reason, storePaid: c.store_paid })) },
      'SLA cancelled orders');
    await notifySlaCancelled(pass.cancelled);
  }
  // Released by a rider who never picked up: tell them, offer it again.
  await Promise.all(pass.reassigned.map(async (o) => {
    try {
      const body = `Order #${label(o)} was given to another rider because it wasn't picked up in time.`;
      await sendPushNotification(await riderToken(o.previous_rider_id), 'Order reassigned', body, riderAssignmentPush(null));
      void createNotification({ userId: o.previous_rider_id, title: 'Order reassigned', body, orderId: o.order_id });
      logger.warn({ order: label(o), orderId: o.order_id, previousRiderId: o.previous_rider_id }, 'SLA: rider did not pick up, order re-offered');
      await triggerDispatch({ id: o.order_id, store_id: o.store_id });
    } catch (err) {
      logger.warn({ err, orderId: o.order_id }, 'SLA re-offer failed');
    }
  }));
  return pass;
}

// Queue consumer: a full batch of any kind asks the runner for another pass.
export async function runOrderSla(
  shouldStop: () => boolean = () => false,
  pass: () => Promise<OrderSlaPass> = runOrderSlaPass,
): Promise<{ more: boolean }> {
  if (shouldStop()) return { more: false };
  const r = await pass();
  const full = [r.prompted, r.reassigned, r.would_cancel, r.cancelled, r.overdue].some(list => list.length >= ORDER_SLA_BATCH);
  return { more: full && !shouldStop() };
}
