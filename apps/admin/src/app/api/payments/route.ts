// Who paid what, what reaches Gloceries, and the Razorpay sync.
// Sums come from migration 20261225100000; the split with stores and riders
// from admin_money_summary. Phones are masked before they leave.

import { recordAdminAudit } from '@/lib/audit';
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { moneyRangeStart, parseMoneyRange, toMoneySummary, type MoneySummaryRow } from '@/lib/moneySummary';
import { maskPhone } from '@/lib/affiliates';
import { transactionsCsv, type Page, type TransactionRow, type CustomerPaymentRow } from '@/lib/payments';

const PAGE = 50;
const CSV_CHUNK = 1000;
const CSV_CAP = 10_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const headers = { 'Cache-Control': 'no-store' };

// Full phone numbers never leave the server from this route.
const maskRows = <T extends { phone: string | null }>(page: Page<T>): Page<T> => ({
  total: page.total,
  rows: page.rows.map((row) => ({ ...row, phone: maskPhone(row.phone) })),
});

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabaseAdmin.rpc(name, args);
  if (error) throw error;
  return data as T;
}

export async function GET(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const range = parseMoneyRange(params.get('range'));
  const from = moneyRangeStart(range);
  const dates = { p_from: from?.toISOString() ?? null, p_to: null };
  const view = params.get('view') ?? 'overview';
  const offset = (Math.max(1, Math.floor(Number(params.get('page')) || 1)) - 1) * PAGE;
  const customer = params.get('customer');
  if (customer && !UUID.test(customer)) return NextResponse.json({ error: 'Unknown customer.' }, { status: 400 });

  try {
    if (view === 'customers') {
      const page = await rpc<Page<CustomerPaymentRow>>('admin_customer_payments', { ...dates, p_limit: PAGE, p_offset: offset });
      return NextResponse.json(maskRows(page), { headers });
    }
    if (view === 'transactions' || view === 'csv') {
      const load = async (limit: number, skip: number) =>
        maskRows(await rpc<Page<TransactionRow>>('admin_payment_transactions', { ...dates, p_limit: limit, p_offset: skip, p_customer: customer }));
      if (view === 'transactions') return NextResponse.json(await load(PAGE, offset), { headers });
      const rows: TransactionRow[] = [];
      for (let skip = 0; skip < CSV_CAP; skip += CSV_CHUNK) {
        const page = await load(CSV_CHUNK, skip);
        rows.push(...page.rows);
        if (page.rows.length < CSV_CHUNK) break;
      }
      await recordAdminAudit(actor, 'export', 'payments', customer, { rows: rows.length, range });
      return new NextResponse(transactionsCsv(rows), {
        headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="payments-${range}.csv"` },
      });
    }
    const [payments, money] = await Promise.all([
      rpc('admin_payment_overview', dates),
      rpc<MoneySummaryRow>('admin_money_summary', dates),
    ]);
    return NextResponse.json({ payments, money: toMoneySummary(money ?? {}, range, from) }, { headers });
  } catch (err) {
    console.error('Payments report failed', { view, code: (err as { code?: string } | null)?.code });
    return NextResponse.json({ error: 'Could not load payments. Check that the latest migration is applied.' }, { status: 500 });
  }
}

// Asks the backend worker to reconcile with Razorpay now. Moves no money.
export async function POST() {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const { error } = await supabaseAdmin.rpc('request_payment_sync', { p_admin_email: actor.email });
  return error
    ? NextResponse.json({ error: 'Could not request a sync.' }, { status: 500 })
    : NextResponse.json({ ok: true });
}
