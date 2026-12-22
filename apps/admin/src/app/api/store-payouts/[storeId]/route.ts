// One store's ledger: balance summary, the latest 200 entries and its payouts.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isUuid } from '@/lib/orders/adminActor';

export async function GET(_req: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { storeId } = await params;
  if (!isUuid(storeId)) return NextResponse.json({ error: 'Unknown store.' }, { status: 404 });
  try {
    const [summary, entries, payouts, store] = await Promise.all([
      supabaseAdmin.rpc('store_money_summary', { p_store: storeId }),
      supabaseAdmin.from('store_ledger_entries')
        .select('id, order_id, type, amount_paise, payable_at, created_at, created_by, reference, notes, orders(order_number)')
        .eq('store_id', storeId).order('created_at', { ascending: false }).limit(200),
      supabaseAdmin.from('store_payouts')
        .select('id, amount_paise, mode, utr, paid_at, covers_until, note, recorded_by, created_at')
        .eq('store_id', storeId).order('covers_until', { ascending: false }).limit(100),
      supabaseAdmin.from('stores').select('id, name, close_time').eq('id', storeId).maybeSingle(),
    ]);
    for (const r of [summary, entries, payouts, store]) if (r.error) throw r.error;
    if (!store.data) return NextResponse.json({ error: 'Unknown store.' }, { status: 404 });
    const s = (summary.data ?? [])[0] as Record<string, number | string | null> | undefined;
    return NextResponse.json({
      store: store.data,
      summary: {
        earnedPaise: Number(s?.earned_paise ?? 0), pendingPaise: Number(s?.pending_paise ?? 0), payablePaise: Number(s?.payable_paise ?? 0),
        paidPaise: Number(s?.paid_paise ?? 0), balancePaise: Number(s?.balance_paise ?? 0),
        nextPayableAt: s?.next_payable_at ?? null, dueBy: s?.due_by ?? null, lastPaidAt: s?.last_paid_at ?? null,
      },
      entries: (entries.data ?? []).map((e) => ({
        id: e.id, type: e.type, amountPaise: Number(e.amount_paise), payableAt: e.payable_at, createdAt: e.created_at,
        createdBy: e.created_by, reference: e.reference, notes: e.notes, orderId: e.order_id,
        orderNumber: (e.orders as unknown as { order_number?: string } | null)?.order_number ?? null,
      })),
      payouts: (payouts.data ?? []).map((p) => ({
        id: p.id, amountPaise: Number(p.amount_paise), mode: p.mode, utr: p.utr, paidAt: p.paid_at,
        coversUntil: p.covers_until, note: p.note, recordedBy: p.recorded_by, createdAt: p.created_at,
      })),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json({ error: (err as { message?: string })?.message ?? 'Could not load the ledger.' }, { status: 500 });
  }
}
