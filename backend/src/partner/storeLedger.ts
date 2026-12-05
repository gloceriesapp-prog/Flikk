// Store money for the partner app, read from the store ledger (migration
// 20261205100000_store_money_ledger.sql). Nothing here computes money: every
// figure is a sum of integer paise rows the database wrote when the order was
// delivered, refunded, adjusted or paid.
//
// Payouts are daily, after the store closes. A recorded payout covers every
// ledger entry that became payable after the previous payout and up to the
// moment it was recorded (store_payouts.covers_until); its order list is the
// earnings in that window. Money that is not paid yet is one "pending" row
// with the fixed id CURRENT_PAYOUT_ID.
//
// The response keeps the weekly shape (week_start/week_end/gross_amount/
// commission_deducted/net_payout in rupees) so partner apps already installed
// keep working; new clients read the *_paise fields.

import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';
import type { Cursor } from '../lib/cursorPagination.js';

export const CURRENT_PAYOUT_ID = '00000000-0000-4000-8000-000000000000';
const PROOF_BUCKET = 'payout-proofs';
const PROOF_LINK_SECONDS = 300;

interface Entry { id: string; order_id: string | null; type: string; amount_paise: number; payable_at: string }
interface Payout { id: string; amount_paise: number; mode: string; utr: string; paid_at: string; covers_until: string; note: string | null; proof_path: string }
interface LineMoney { order_id: string; gross_paise: number; commission_paise: number; gst_on_commission_paise: number; tcs_paise: number; tds_paise: number; net_paise: number }

export interface WindowMoney {
  grossPaise: number; commissionPaise: number; gstPaise: number; tcsPaise: number; tdsPaise: number;
  earningsPaise: number; adjustmentsPaise: number; orderCount: number;
}

const rupees = (paise: number) => paise / 100;
const istDate = (iso: string) => new Date(new Date(iso).getTime() + 330 * 60_000).toISOString().slice(0, 10);
const nextDay = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

// Old builds know 'upi' | 'bank_transfer' only.
const legacyMode = (mode: string) => (mode === 'upi' ? 'upi' : 'bank_transfer');

export function windowMoney(entries: Entry[], lines: LineMoney[]): WindowMoney {
  const earned = new Set(entries.filter(e => e.type === 'ORDER_EARNING' && e.order_id).map(e => e.order_id!));
  const inWindow = lines.filter(l => earned.has(l.order_id));
  const sum = (key: keyof Omit<LineMoney, 'order_id'>) => inWindow.reduce((total, l) => total + Number(l[key]), 0);
  return {
    grossPaise: sum('gross_paise'), commissionPaise: sum('commission_paise'), gstPaise: sum('gst_on_commission_paise'),
    tcsPaise: sum('tcs_paise'), tdsPaise: sum('tds_paise'),
    earningsPaise: entries.filter(e => e.type === 'ORDER_EARNING').reduce((t, e) => t + Number(e.amount_paise), 0),
    adjustmentsPaise: entries.filter(e => e.type !== 'ORDER_EARNING' && e.type !== 'PAYOUT').reduce((t, e) => t + Number(e.amount_paise), 0),
    orderCount: earned.size,
  };
}

async function entriesBetween(storeId: string, after: string | null, upTo: string | null): Promise<Entry[]> {
  let query = supabase.from('store_ledger_entries').select('id, order_id, type, amount_paise, payable_at')
    .eq('store_id', storeId).neq('type', 'PAYOUT');
  if (after) query = query.gt('payable_at', after);
  if (upTo) query = query.lte('payable_at', upTo);
  const { data, error } = await query.order('payable_at').limit(5000);
  if (error) throw error;
  return (data ?? []) as Entry[];
}

async function linesFor(orderIds: string[]): Promise<LineMoney[]> {
  if (!orderIds.length) return [];
  const { data, error } = await supabase.from('order_line_money')
    .select('order_id, gross_paise, commission_paise, gst_on_commission_paise, tcs_paise, tds_paise, net_paise').in('order_id', orderIds);
  if (error) throw error;
  return (data ?? []) as LineMoney[];
}

async function summary(storeId: string) {
  const { data, error } = await supabase.rpc('store_money_summary', { p_store: storeId });
  if (error) throw error;
  const row = (data ?? [])[0] as Record<string, number | string | null> | undefined;
  return {
    earnedPaise: Number(row?.earned_paise ?? 0), pendingPaise: Number(row?.pending_paise ?? 0),
    payablePaise: Number(row?.payable_paise ?? 0), paidPaise: Number(row?.paid_paise ?? 0),
    balancePaise: Number(row?.balance_paise ?? 0), nextPayableAt: (row?.next_payable_at as string | null) ?? null,
    dueBy: (row?.due_by as string | null) ?? null, lastPaidAt: (row?.last_paid_at as string | null) ?? null,
  };
}
export const storeMoneySummary = summary;

function row(id: string, storeId: string, start: string, endExclusive: string, money: WindowMoney, netPaise: number,
  extra: Record<string, unknown>) {
  return {
    id, store_id: storeId, week_start: start, week_end: endExclusive,
    gross_amount: rupees(money.grossPaise), commission_deducted: rupees(money.commissionPaise), net_payout: rupees(netPaise),
    order_count: money.orderCount,
    grossPaise: money.grossPaise, commissionPaise: money.commissionPaise, gstOnCommissionPaise: money.gstPaise,
    tcsPaise: money.tcsPaise, tdsPaise: money.tdsPaise, earningsPaise: money.earningsPaise,
    adjustmentsPaise: money.adjustmentsPaise, amountPaise: netPaise,
    ...extra,
  };
}

// One page of payouts, newest first; the first page starts with the pending row.
export async function payoutRows(storeId: string, limit: number, cursor: Cursor | null) {
  let query = supabase.from('store_payouts').select('id, amount_paise, mode, utr, paid_at, covers_until, note, proof_path').eq('store_id', storeId);
  if (cursor) query = query.or(`covers_until.lt.${cursor.at},and(covers_until.eq.${cursor.at},id.lt.${cursor.id})`);
  // One extra beyond the next-page probe: the window start of the oldest row.
  const { data, error } = await query.order('covers_until', { ascending: false }).order('id', { ascending: false }).limit(limit + 2);
  if (error) throw error;
  const payouts = (data ?? []) as Payout[];
  const shown = payouts.slice(0, limit + 1);
  const oldestStart = payouts.length > limit + 1 ? payouts[limit + 1]!.covers_until : null;
  const entries = await entriesBetween(storeId, oldestStart, null);
  const lines = await linesFor([...new Set(entries.filter(e => e.order_id).map(e => e.order_id!))]);

  const rows: (ReturnType<typeof row> & { coversUntil: string })[] = [];
  if (!cursor) {
    const latest = payouts[0]?.covers_until ?? null;
    const pending = entries.filter(e => !latest || e.payable_at > latest);
    const s = await summary(storeId);
    if (pending.length || s.balancePaise !== 0) {
      const money = windowMoney(pending, lines);
      const today = istDate(new Date().toISOString());
      rows.push({
        ...row(CURRENT_PAYOUT_ID, storeId, latest ? istDate(latest) : (pending[0] ? istDate(pending[0].payable_at) : today), nextDay(today), money, s.balancePaise, {
          status: 'pending', paid_at: null, paidAt: null, utr: null, payment_note: null, paymentMode: null,
          payablePaise: s.payablePaise, pendingPaise: s.pendingPaise, dueBy: s.dueBy, nextPayableAt: s.nextPayableAt, proofAvailable: false,
        }),
        coversUntil: new Date().toISOString(),
      });
    }
  }
  shown.forEach((p, i) => {
    const start = shown[i + 1]?.covers_until ?? (i === shown.length - 1 ? oldestStart : null);
    const inWindow = entries.filter(e => e.payable_at <= p.covers_until && (!start || e.payable_at > start));
    const money = windowMoney(inWindow, lines);
    rows.push({
      ...row(p.id, storeId, start ? istDate(start) : (inWindow[0] ? istDate(inWindow[0].payable_at) : istDate(p.covers_until)),
        nextDay(istDate(p.covers_until)), money, Number(p.amount_paise), {
          status: 'paid', paid_at: p.paid_at, paidAt: p.paid_at, utr: p.utr, payment_note: p.note,
          paymentMode: legacyMode(p.mode), mode: p.mode, proofAvailable: true,
        }),
      coversUntil: p.covers_until,
    });
  });
  return rows;
}

// Orders in one payout's window (or the pending row's), with their money.
export async function payoutOrders(storeId: string, payoutId: string) {
  let start: string | null = null; let end: string | null = null; let net: number;
  if (payoutId === CURRENT_PAYOUT_ID) {
    const { data, error } = await supabase.from('store_payouts').select('covers_until').eq('store_id', storeId)
      .order('covers_until', { ascending: false }).limit(1);
    if (error) throw error;
    start = data?.[0]?.covers_until ?? null;
    net = (await summary(storeId)).balancePaise;
  } else {
    const { data: payout, error } = await supabase.from('store_payouts').select('covers_until, amount_paise')
      .eq('id', payoutId).eq('store_id', storeId).maybeSingle();
    if (error) throw error;
    if (!payout) throw new AppError(404, 'PAYOUT_NOT_FOUND', 'No payout with that id for this store.');
    end = payout.covers_until; net = Number(payout.amount_paise);
    const { data: prev, error: prevError } = await supabase.from('store_payouts').select('covers_until').eq('store_id', storeId)
      .lt('covers_until', payout.covers_until).order('covers_until', { ascending: false }).limit(1);
    if (prevError) throw prevError;
    start = prev?.[0]?.covers_until ?? null;
  }
  const entries = (await entriesBetween(storeId, start, end)).filter(e => e.type === 'ORDER_EARNING' && e.order_id);
  const ids = entries.map(e => e.order_id!);
  const [lines, orders] = await Promise.all([
    linesFor(ids),
    ids.length ? supabase.from('orders').select('id, order_number, delivered_at').eq('store_id', storeId).in('id', ids) : Promise.resolve({ data: [], error: null }),
  ]);
  if (orders.error) throw orders.error;
  const byOrder = new Map((orders.data ?? []).map(o => [o.id, o]));
  const items = entries.map(e => {
    const money = windowMoney([e], lines);
    const order = byOrder.get(e.order_id!);
    return {
      id: e.order_id!, orderNumber: order?.order_number ?? '', deliveredAt: order?.delivered_at ?? e.payable_at,
      grossAmount: rupees(money.grossPaise), commissionAmount: rupees(money.commissionPaise), netAmount: rupees(Number(e.amount_paise)),
      commissionRate: money.grossPaise > 0 ? Math.round((money.commissionPaise / money.grossPaise) * 10000) / 10000 : 0,
      grossPaise: money.grossPaise, commissionPaise: money.commissionPaise, gstOnCommissionPaise: money.gstPaise,
      tcsPaise: money.tcsPaise, tdsPaise: money.tdsPaise, netPaise: Number(e.amount_paise),
    };
  }).sort((a, b) => b.deliveredAt.localeCompare(a.deliveredAt));
  return { items, summary: { netTotal: rupees(net), netTotalPaise: net, orderCount: items.length } };
}

// A short-lived link to the payment screenshot, only for this store's payout.
export async function payoutProofLink(storeId: string, payoutId: string): Promise<string> {
  const { data: payout, error } = await supabase.from('store_payouts').select('proof_path')
    .eq('id', payoutId).eq('store_id', storeId).maybeSingle();
  if (error) throw error;
  if (!payout) throw new AppError(404, 'PAYOUT_NOT_FOUND', 'No payout with that id for this store.');
  if (!payout.proof_path.startsWith(`${storeId}/`)) throw new AppError(404, 'PAYOUT_NOT_FOUND', 'No payout with that id for this store.');
  const { data, error: linkError } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(payout.proof_path, PROOF_LINK_SECONDS);
  if (linkError || !data?.signedUrl) throw new AppError(503, 'PROOF_UNAVAILABLE', 'The payment screenshot could not be opened. Try again.');
  return data.signedUrl;
}

// Today's earnings (IST), from the ledger: what the dashboard card shows.
export async function earnedTodayPaise(storeId: string, startIso: string, endIso: string): Promise<number> {
  const { data, error } = await supabase.from('store_ledger_entries').select('amount_paise, orders!inner(delivered_at)')
    .eq('store_id', storeId).eq('type', 'ORDER_EARNING')
    .gte('orders.delivered_at', startIso).lt('orders.delivered_at', endIso).limit(5000);
  if (error) throw error;
  return (data ?? []).reduce((total, e) => total + Number(e.amount_paise), 0);
}
