// Store payouts list: every store with ledger money, what it is owed now
// (payable), what becomes payable at its next close (pending) and when its
// payout is due (payable money + 90 minutes after close, money_settings).
// All figures are paise from store_money_summary (migration 20261205100000).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';

interface SummaryRow {
  store_id: string; earned_paise: number; pending_paise: number; payable_paise: number; paid_paise: number;
  balance_paise: number; next_payable_at: string | null; due_by: string | null; last_paid_at: string | null;
}

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const { data, error } = await supabaseAdmin.rpc('store_money_summary', { p_store: null });
    if (error) throw error;
    const rows = (data ?? []) as SummaryRow[];
    const ids = rows.map((r) => r.store_id);
    const stores = ids.length
      ? await supabaseAdmin.from('stores').select('id, name, close_time, payout_method, payout_upi_id, payout_bank_account_number, payout_bank_ifsc, payout_account_holder_name, payout_details_status').in('id', ids)
      : { data: [], error: null };
    if (stores.error) throw stores.error;
    const byId = new Map((stores.data ?? []).map((s) => [s.id, s]));
    const now = Date.now();
    const list = rows.map((r) => {
      const s = byId.get(r.store_id);
      const method = s?.payout_method === 'upi' ? 'upi' : s?.payout_method ? 'bank' : null;
      return {
        storeId: r.store_id,
        storeName: s?.name ?? 'Unknown store',
        closeTime: s?.close_time ?? null,
        earnedPaise: Number(r.earned_paise), pendingPaise: Number(r.pending_paise), payablePaise: Number(r.payable_paise),
        paidPaise: Number(r.paid_paise), balancePaise: Number(r.balance_paise),
        nextPayableAt: r.next_payable_at, dueBy: r.due_by, lastPaidAt: r.last_paid_at,
        overdue: Boolean(r.due_by && Date.parse(r.due_by) < now && Number(r.payable_paise) > 0),
        payee: {
          method,
          upiId: s?.payout_upi_id ?? null,
          accountLast4: s?.payout_bank_account_number ? String(s.payout_bank_account_number).slice(-4) : null,
          ifsc: s?.payout_bank_ifsc ?? null,
          holderName: s?.payout_account_holder_name ?? null,
          verified: s?.payout_details_status === 'verified',
        },
      };
    });
    // Due first (overdue, then soonest), then the rest by name.
    list.sort((a, b) => Number(b.overdue) - Number(a.overdue)
      || (a.dueBy && b.dueBy ? a.dueBy.localeCompare(b.dueBy) : a.dueBy ? -1 : b.dueBy ? 1 : 0)
      || a.storeName.localeCompare(b.storeName));
    return NextResponse.json(list, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    const message = (err as { message?: string })?.message ?? 'Could not load store payouts.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
