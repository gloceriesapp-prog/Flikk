import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { validateWelcomeOffer } from '../../../../../../packages/welcome-delivery/config.cjs';
export async function GET(request: Request) {
  const { denied } = await requireAdmin(); if (denied) return denied;
  try {
    const url = new URL(request.url);
    const before = url.searchParams.get('before');
    const beforeId = url.searchParams.get('beforeId');
    const customer = url.searchParams.get('customer');
    const device = url.searchParams.get('device');
    for (const id of [beforeId, customer, device]) if (id && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: 'Enter a valid customer or device ID.' }, { status: 400 });
    if (before && !Number.isFinite(Date.parse(before))) return NextResponse.json({ error: 'Invalid history cursor.' }, { status: 400 });
    let history = supabaseAdmin.from('welcome_delivery_redemptions').select('id,customer_id,device_id,kind,target_id,state,waived,created_at').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(51);
    if (before) {
      const stamp = new Date(before).toISOString();
      history = beforeId ? history.or(`created_at.lt.${stamp},and(created_at.eq.${stamp},id.lt.${beforeId})`) : history.lt('created_at', stamp);
    }
    if (customer) history = history.eq('customer_id', customer);
    if (device) history = history.eq('device_id', device);
    const [settings, rows, metrics, audit] = await Promise.all([
      supabaseAdmin.from('delivery_settings').select('welcome_offer').single(), history,
      supabaseAdmin.rpc('welcome_delivery_metrics'),
      supabaseAdmin.from('welcome_delivery_audit').select('id,actor,action,reason,created_at').order('id', { ascending: false }).limit(50),
    ]);
    if (settings.error || rows.error || metrics.error || audit.error) throw new Error();
    const page = (rows.data ?? []).slice(0,50);
    const last = page.at(-1);
    return NextResponse.json({ config: settings.data.welcome_offer, history: page,
      nextCursor: (rows.data?.length ?? 0)>50 && last ? { before: last.created_at, beforeId: last.id } : null, metrics: metrics.data, audit: audit.data,
      // Phone-only rollout still requires a migrated database and tested backend.
      // Provider/device verification is deferred, not an activation prerequisite.
      activationReady: settings.data.welcome_offer?.identityMode === 'phone' && settings.data.welcome_offer?.feeScope === 'delivery_only' && process.env.WELCOME_DELIVERY_ACTIVATION_READY === 'true' }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return NextResponse.json({ error: 'Welcome delivery settings require the database update. Existing fees can still be edited.' }, { status: 503 }); }
}
export async function PATCH(request: Request) {
  const { actor, denied } = await requireAdmin(); if (denied) return denied;
  let body;
  try {
    body = await request.json();
    if (typeof body.reason!=='string' || body.reason.trim().length<8 || body.reason.length>500) throw new Error('Add a reason of 8–500 characters.');
    body.config = validateWelcomeOffer(body.config);
    if (body.config.enabled && process.env.WELCOME_DELIVERY_ACTIVATION_READY !== 'true') throw new Error('The phone-only database and backend rollout must be ready before activation.');
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid settings.' }, { status: 400 }); }
  const { data, error } = await supabaseAdmin.rpc('save_welcome_delivery_offer', { p_actor: actor.email, p_reason: body.reason.trim(), p_expected_version: body.config.version, p_config: body.config });
  if (error) return NextResponse.json({ error: error.code==='P0421' ? 'Settings changed. Reload before saving.' : 'Could not save welcome delivery settings.' }, { status: error.code==='P0421' ? 409 : 503 });
  return NextResponse.json({ config: data });
}
export async function POST(request: Request) {
  const { actor, denied } = await requireAdmin(); if (denied) return denied;
  let body;
  try { body = await request.json();
    if (typeof body.reason!=='string' || body.reason.trim().length<8 || body.reason.length>500 || !/^[0-9a-f-]{36}$/i.test(body.id)) throw new Error();
  } catch { return NextResponse.json({ error: 'Choose a consumed redemption and add a reason of 8–500 characters.' }, { status: 400 }); }
  const { error } = await supabaseAdmin.rpc('correct_welcome_delivery', { p_actor: actor.email, p_reason: body.reason.trim(), p_id: body.id });
  return error ? NextResponse.json({ error: 'Only consumed rewards can be corrected. Cancel pending orders through the normal order flow.' }, { status: 409 }) : NextResponse.json({ ok: true });
}
