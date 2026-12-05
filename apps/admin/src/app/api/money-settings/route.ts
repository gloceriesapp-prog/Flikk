// Store money settings: GST on commission, TCS and TDS rates (basis points,
// 100 = 1%) and how soon after closing a store's payout is due. Each save is
// a new row (money_settings is append-only) and applies to orders delivered
// from then on; delivered orders keep the rates frozen on their lines.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await supabaseAdmin.from('money_settings')
    .select('id, gst_on_commission_bps, tcs_bps, tds_bps, payout_due_minutes_after_close, effective_from, created_by, reason')
    .order('effective_from', { ascending: false }).order('id', { ascending: false }).limit(10);
  if (error) return NextResponse.json({ error: 'Could not load money settings.' }, { status: 500 });
  return NextResponse.json({ current: data?.[0] ?? null, history: data ?? [] });
}

export async function PATCH(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const n = (key: string) => Number(body?.[key]);
  const gst = n('gstOnCommissionBps'); const tcs = n('tcsBps'); const tds = n('tdsBps'); const due = n('payoutDueMinutesAfterClose');
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
  if (![gst, tcs, tds, due].every(Number.isInteger) || gst < 0 || gst > 5000 || tcs < 0 || tcs > 1000 || tds < 0 || tds > 1000 || due < 0 || due > 1440)
    return NextResponse.json({ error: 'Rates are whole basis points (GST 0–5000, TCS and TDS 0–1000) and the due time 0–1440 minutes.' }, { status: 400 });
  if (reason.length < 8 || reason.length > 500) return NextResponse.json({ error: 'Say why the rates change (at least 8 characters), e.g. the CA confirmation.' }, { status: 400 });
  const { data, error } = await supabaseAdmin.rpc('update_money_settings', {
    p_gst_bps: gst, p_tcs_bps: tcs, p_tds_bps: tds, p_due_minutes: due, p_reason: reason, p_admin_email: actor.email,
  });
  if (error) return NextResponse.json({ error: 'Could not save money settings.' }, { status: 500 });
  return NextResponse.json(data);
}
