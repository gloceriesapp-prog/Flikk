// CSV for the CA, one period (IST days, inclusive): every delivered order line
// with store gross, commission, GST on commission, TCS, TDS and net, then
// every ledger movement (reversals, adjustments, payouts with UTR). Amounts in
// rupees with two decimals, computed from integer paise.
import { recordAdminAudit } from '@/lib/audit';
import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const money = (paise: number) => (paise / 100).toFixed(2);
const cell = (value: unknown) => {
  const text = value == null ? '' : String(value);
  // Quote everything and neutralise spreadsheet formulas.
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const from = request.nextUrl.searchParams.get('from') ?? '';
  const to = request.nextUrl.searchParams.get('to') ?? '';
  if (!DAY.test(from) || !DAY.test(to) || from > to) return NextResponse.json({ error: 'Choose a from and to date (YYYY-MM-DD).' }, { status: 400 });
  const start = `${from}T00:00:00+05:30`;
  const end = new Date(Date.parse(`${to}T00:00:00+05:30`) + 86_400_000).toISOString();
  try {
    const [lines, ledger] = await Promise.all([
      supabaseAdmin.from('order_line_money')
        .select('order_id, quantity, unit_price_paise, gross_paise, commission_rate_bps, commission_paise, gst_on_commission_paise, tcs_paise, tds_paise, net_paise, legacy, stores(name, gst_number, pan_number), orders!inner(order_number, delivered_at)')
        .gte('orders.delivered_at', start).lt('orders.delivered_at', end).limit(50000),
      supabaseAdmin.from('store_ledger_entries')
        .select('type, amount_paise, created_at, reference, notes, stores(name), orders(order_number)')
        .neq('type', 'ORDER_EARNING').gte('created_at', start).lt('created_at', end).order('created_at').limit(50000),
    ]);
    if (lines.error) throw lines.error;
    if (ledger.error) throw ledger.error;
    const out: string[] = [];
    out.push(['Section', 'Date (IST)', 'Store', 'Store GSTIN', 'Store PAN', 'Order', 'Qty', 'Unit price', 'Store gross', 'Commission %', 'Commission', 'GST on commission', 'TCS', 'TDS', 'Store net', 'Reference', 'Notes'].map(cell).join(','));
    for (const l of lines.data ?? []) {
      const store = l.stores as unknown as { name?: string; gst_number?: string; pan_number?: string } | null;
      const order = l.orders as unknown as { order_number?: string; delivered_at?: string } | null;
      out.push(['Order line', order?.delivered_at ? new Date(order.delivered_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '',
        store?.name, store?.gst_number, store?.pan_number, order?.order_number, l.quantity, money(l.unit_price_paise), money(l.gross_paise),
        (l.commission_rate_bps / 100).toFixed(2), money(l.commission_paise), money(l.gst_on_commission_paise), money(l.tcs_paise),
        money(l.tds_paise), money(l.net_paise), '', l.legacy ? 'Before the ledger: no tax deducted' : ''].map(cell).join(','));
    }
    for (const e of ledger.data ?? []) {
      const store = e.stores as unknown as { name?: string } | null;
      const order = e.orders as unknown as { order_number?: string } | null;
      out.push([e.type === 'PAYOUT' ? 'Payout' : e.type === 'ADJUSTMENT' ? 'Adjustment' : 'Reversal',
        new Date(e.created_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), store?.name, '', '', order?.order_number ?? '',
        '', '', '', '', '', '', '', '', money(e.amount_paise), e.reference, e.notes].map(cell).join(','));
    }
    await recordAdminAudit(actor, 'export', 'store_money', null, { from, to, rows: out.length - 1 });
    return new NextResponse(`${out.join('\r\n')}\r\n`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="gloceries-store-money-${from}-to-${to}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return NextResponse.json({ error: (err as { message?: string })?.message ?? 'Could not build the export.' }, { status: 500 });
  }
}
