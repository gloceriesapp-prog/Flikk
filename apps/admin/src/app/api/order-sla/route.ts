// Delivery SLA settings and what it did in the last 24 hours (migration
// 20261213090000, backend jobs/orderSla.ts). Its own route so a save here
// never resends the delivery fee form. Bounds match the migration's CHECKs.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';

const SLA_MINUTE_FIELDS = [
  'no_rider_prompt_minutes',
  'no_rider_cancel_minutes',
  'rider_no_pickup_reassign_minutes',
  'rider_no_pickup_cancel_minutes',
  'delivery_overdue_alert_minutes',
  'final_pickup_cutoff_minutes',
] as const;
const SELECT = ['id', 'sla_mode', 'sla_refund_days', ...SLA_MINUTE_FIELDS].join(',');

async function load() {
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const [{ data, error }, { data: events, error: eventsError }] = await Promise.all([
    supabaseAdmin.from('delivery_settings').select(SELECT).single(),
    supabaseAdmin.from('order_sla_events').select('action').gte('created_at', since).limit(5000),
  ]);
  if (error) throw error;
  if (eventsError) throw eventsError;
  const last24h: Record<string, number> = {};
  for (const e of events ?? []) last24h[e.action] = (last24h[e.action] ?? 0) + 1;
  return { settings: data, last24h };
}

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    return NextResponse.json(await load(), { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not load delivery SLA settings.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const body = await request.json();
    const update: Record<string, number | string | null> = {};
    for (const field of SLA_MINUTE_FIELDS) {
      const v = body[field];
      if (v === undefined) continue;
      if (!Number.isInteger(v) || v < 1 || v > 1440) throw new Error('Every SLA time must be a whole number from 1 to 1440 minutes.');
      update[field] = v;
    }
    if (body.sla_mode !== undefined) {
      if (body.sla_mode !== 'alert_only' && body.sla_mode !== 'enforce') throw new Error('Mode must be alert only or enforce.');
      update.sla_mode = body.sla_mode;
    }
    if (body.sla_refund_days !== undefined) {
      const d = body.sla_refund_days;
      if (d !== null && (!Number.isInteger(d) || d < 1 || d > 60)) throw new Error('Refund days must be blank or 1 to 60.');
      update.sla_refund_days = d;
    }
    const { data: row, error: readError } = await supabaseAdmin.from('delivery_settings').select('id').single();
    if (readError) throw readError;
    const { error } = await supabaseAdmin.from('delivery_settings').update({ ...update, updated_at: new Date().toISOString() }).eq('id', row.id);
    if (error) throw error;
    return NextResponse.json(await load());
  } catch (err) {
    if (err instanceof Error) return NextResponse.json({ error: err.message }, { status: 400 });
    return NextResponse.json({ error: 'Could not save delivery SLA settings.' }, { status: 500 });
  }
}
