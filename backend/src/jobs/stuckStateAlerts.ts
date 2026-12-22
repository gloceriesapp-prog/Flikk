import { supabase } from '../db/supabase.js';
import { logger } from '../lib/logger.js';
import { metrics } from '../observability/metrics.js';

// logger.error only reaches Sentry when the line carries an `err`
// (lib/logger.ts). These states mean money is owed to a customer or a store,
// so they must page someone, not only sit in the log. Named so each class
// groups as its own Sentry issue.
export class OperatorAlert extends Error {
  constructor(message: string) { super(message); this.name = 'OperatorAlert'; }
}

// Issue #26: a loud, pipeline-friendly alert on money/dispatch states that
// have gone stuck. No paid SaaS — just a metric the founder's Prometheus can
// alert on and a WARN/ERROR structured log the log pipeline can page on.
//
// Covered here (periodic scan):
//   - refund jobs stuck 'processing'/'queued' past STUCK_REFUND_MINUTES, and
//     any refund already 'failed'/'manual_required' (needs a hand, any age).
//   - orders still searching for a rider (offered, nobody accepted) more than
//     STUCK_DISPATCH_MINUTES after the store accepted them. Measured from
//     accepted_at, not the latest offer: the widest ring repeats every minute
//     (migration 20261026090000), so the offer time never gets old.
//
// PAYMENT_REVIEW_REQUIRED is NOT a persisted order state (it is only ever an
// API error raised when provider records disagree with ours), so it cannot be
// scanned for. It is surfaced as an event counter at the error boundary
// instead (middleware/errorHandler.ts: flikk_payment_review_required_total).

export const STUCK_REFUND_MINUTES = Number(process.env.STUCK_REFUND_MINUTES ?? 15);
export const STUCK_DISPATCH_MINUTES = Number(process.env.STUCK_DISPATCH_MINUTES ?? 3);
const REFUND_ACTION_STATES = new Set(['failed', 'manual_required']);
const REFUND_IN_FLIGHT_STATES = new Set(['queued', 'processing']);

export interface RefundRow { status: string; updated_at: string | null }
export interface RefundSummary { processingStuck: number; needingAction: number }
export interface StuckStateSummary extends RefundSummary { dispatchExhausted: number }

// Pure: classify refund rows into "in-flight too long" vs "needs a human".
// A row with no/unparseable updated_at is treated as old (fail loud, not silent).
export function summarizeStuckRefunds(rows: RefundRow[], now: number, stuckMs: number): RefundSummary {
  let processingStuck = 0;
  let needingAction = 0;
  for (const row of rows) {
    if (REFUND_ACTION_STATES.has(row.status)) {
      needingAction++;
    } else if (REFUND_IN_FLIGHT_STATES.has(row.status)) {
      const at = row.updated_at ? Date.parse(row.updated_at) : NaN;
      if (!Number.isFinite(at) || at <= now - stuckMs) processingStuck++;
    }
  }
  return { processingStuck, needingAction };
}

async function fetchRefundRows(): Promise<RefundRow[]> {
  const [orderJobs, tripJobs] = await Promise.all([
    supabase.from('order_refund_jobs').select('status,updated_at').neq('status', 'completed'),
    supabase.from('trip_refunds').select('status,updated_at').neq('status', 'completed'),
  ]);
  if (orderJobs.error) throw orderJobs.error;
  if (tripJobs.error) throw tripJobs.error;
  return [...(orderJobs.data ?? []), ...(tripJobs.data ?? [])] as RefundRow[];
}

async function countExhaustedDispatch(now: number): Promise<number> {
  const cutoff = new Date(now - STUCK_DISPATCH_MINUTES * 60_000).toISOString();
  const { count, error } = await supabase.from('orders').select('id', { count: 'exact', head: true })
    .in('status', ['placed', 'packed']).is('rider_id', null).not('dispatch_broadcast_at', 'is', null)
    .not('accepted_at', 'is', null).lt('accepted_at', cutoff);
  if (error) throw error;
  return count ?? 0;
}

// Scheduled job (workers/jobs.ts). Emits gauges on the shared registry and a
// loud log per non-zero class so the existing pipeline can alert on either.
export async function runStuckStateAlerts(
  _scheduledFor: Date = new Date(),
  guard: () => Promise<void> = async () => {},
): Promise<StuckStateSummary> {
  await guard();
  const now = Date.now();
  const [refundRows, dispatchExhausted] = await Promise.all([fetchRefundRows(), countExhaustedDispatch(now)]);
  const [captures, unconfirmed, advancedUnpaid] = await Promise.all([
    supabase.from('payment_capture_inbox').select('payment_id', { count: 'exact', head: true }).in('state', ['unmatched', 'review']),
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('payment_method', 'online').is('provider_payment_id', null).eq('status', 'placed').lt('reservation_expires_at', new Date(now - 15 * 60000).toISOString()),
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('payment_method', 'online').is('provider_payment_id', null).in('status', ['packed', 'out_for_delivery', 'delivered']),
  ]);
  for (const result of [captures, unconfirmed, advancedUnpaid]) if (result.error) throw result.error;
  metrics.gauge('flikk_payment_captures_needing_review', captures.count ?? 0);
  metrics.gauge('flikk_payment_pending_overdue', unconfirmed.count ?? 0);
  metrics.gauge('flikk_payment_unpaid_fulfilment', advancedUnpaid.count ?? 0);
  if ((captures.count ?? 0) + (unconfirmed.count ?? 0) + (advancedUnpaid.count ?? 0) > 0) logger.error({
    err: new OperatorAlert('Payment reconciliation requires operator review'),
    unmatchedCaptures: captures.count, overduePayments: unconfirmed.count, unpaidFulfilment: advancedUnpaid.count,
  }, 'Payment reconciliation requires operator review');
  const refunds = summarizeStuckRefunds(refundRows, now, STUCK_REFUND_MINUTES * 60_000);

  // Store ledger checks (migration 20261205110000): a store not paid within
  // its due time after close, a negative balance, a delivery that earned
  // nothing, an earning that disagrees with its frozen lines.
  const { data: money, error: moneyError } = await supabase.rpc('store_money_alerts');
  if (moneyError) throw moneyError;
  const m = (money ?? {}) as Record<string, number>;
  metrics.gauge('flikk_store_payouts_overdue', Number(m.overdue_payouts ?? 0));
  metrics.gauge('flikk_store_balances_negative', Number(m.negative_balances ?? 0));
  metrics.gauge('flikk_store_deliveries_unearned', Number(m.unearned_deliveries ?? 0));
  metrics.gauge('flikk_store_earning_mismatches', Number(m.earning_mismatches ?? 0));
  if (Number(m.overdue_payouts ?? 0) > 0) {
    logger.error({ err: new OperatorAlert('Store payouts overdue'), stores: m.overdue_payouts, overduePaise: m.overdue_paise }, 'Store payouts overdue: pay and record them on the Store payouts page');
  }
  if (Number(m.unearned_deliveries ?? 0) + Number(m.earning_mismatches ?? 0) > 0) {
    logger.error({ err: new OperatorAlert('Store ledger needs review'), unearnedDeliveries: m.unearned_deliveries, earningMismatches: m.earning_mismatches }, 'Store ledger needs review');
  }
  if (Number(m.negative_balances ?? 0) > 0) {
    logger.warn({ stores: m.negative_balances }, 'Stores owe money back; it comes off their next payout');
  }

  metrics.gauge('flikk_stuck_refunds_processing', refunds.processingStuck);
  metrics.gauge('flikk_stuck_refunds_action_required', refunds.needingAction);
  metrics.gauge('flikk_stuck_dispatch_unassigned', dispatchExhausted);

  if (refunds.needingAction > 0) {
    logger.error({ err: new OperatorAlert('Refunds need manual action'), needingAction: refunds.needingAction }, 'Refunds need manual action (failed/manual_required)');
  }
  if (refunds.processingStuck > 0) {
    logger.warn({ processingStuck: refunds.processingStuck, thresholdMinutes: STUCK_REFUND_MINUTES }, 'Refund jobs stuck in flight past threshold');
  }
  if (dispatchExhausted > 0) {
    logger.warn({ dispatchExhausted, thresholdMinutes: STUCK_DISPATCH_MINUTES }, 'Accepted orders still have no rider');
  }
  return { ...refunds, dispatchExhausted };
}
