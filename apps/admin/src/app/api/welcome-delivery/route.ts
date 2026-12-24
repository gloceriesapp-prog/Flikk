import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { canonicalPhone, maskPhone, phoneVariants } from '@/lib/affiliates';
import { validateWelcomeOffer } from '../../../../../../packages/welcome-delivery/config.cjs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NO_STORE = { headers: { 'Cache-Control': 'no-store' } };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const activationReady = () => process.env.WELCOME_DELIVERY_ACTIVATION_READY === 'true';

function reasonFrom(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length < 8 || value.length > 500) throw new Error('Add a reason of 8–500 characters.');
  return value.trim();
}

export async function GET() {
  const { denied } = await requireAdmin(); if (denied) return denied;
  try {
    const [settings, report, audit] = await Promise.all([
      supabaseAdmin.from('delivery_settings').select('welcome_ladder, free_delivery_enabled, free_delivery_threshold').single(),
      supabaseAdmin.rpc('welcome_ladder_report'),
      supabaseAdmin.from('welcome_delivery_audit').select('id,actor,action,reason,created_at').order('id', { ascending: false }).limit(50),
    ]);
    if (settings.error || report.error || audit.error) throw new Error();
    return NextResponse.json({
      config: settings.data.welcome_ladder, report: report.data, audit: audit.data, activationReady: activationReady(),
      freeDeliveryFrom: settings.data.free_delivery_enabled ? Number(settings.data.free_delivery_threshold) : null,
    }, NO_STORE);
  } catch { return fail('The welcome offer needs the latest database update. Fees can still be edited.', 503); }
}

export async function PATCH(request: Request) {
  const { actor, denied } = await requireAdmin(); if (denied) return denied;
  let config, reason;
  try {
    const body = await request.json();
    reason = reasonFrom(body?.reason);
    config = validateWelcomeOffer(body.config);
    if (config.enabled && !activationReady()) throw new Error('The offer cannot be turned on until the database and backend updates are live.');
  } catch (error) { return fail(error instanceof Error ? error.message : 'Invalid settings.', 400); }
  const { data, error } = await supabaseAdmin.rpc('save_welcome_ladder', { p_actor: actor.email, p_reason: reason, p_expected_version: config.version, p_config: config });
  if (error) return error.code === 'P0421' ? fail('Settings changed. Reload before saving.', 409) : fail('Could not save the welcome offer.', 503);
  return NextResponse.json({ config: data });
}

// Looking a customer up is a POST so the phone number never lands in a URL or
// an access log. The answer only ever carries the masked number.
async function lookup(phone: unknown) {
  const canonical = typeof phone === 'string' ? canonicalPhone(phone) : null;
  if (!canonical) return fail('Enter a 10-digit mobile number.', 400);
  const found = await supabaseAdmin.from('users').select('id, name, phone, created_at').eq('role', 'customer').in('phone', phoneVariants(canonical)).limit(1).maybeSingle();
  if (found.error) return fail('Could not look up this customer.', 503);
  if (!found.data) return fail('No customer has signed up with this number.', 404);
  const { data, error } = await supabaseAdmin.rpc('welcome_ladder_lookup', { p_customer: found.data.id });
  if (error) return fail('Could not load this customer’s welcome offer.', 503);
  return NextResponse.json({ customer: { id: found.data.id, name: found.data.name, phoneMasked: maskPhone(found.data.phone), joinedAt: found.data.created_at }, ...data }, NO_STORE);
}

export async function POST(request: Request) {
  const { actor, denied } = await requireAdmin(); if (denied) return denied;
  let body, reason;
  try {
    body = await request.json();
    if (body?.action === 'lookup') return await lookup(body.phone);
    if (body?.action !== 'restore' && body?.action !== 'allow_device') throw new Error('Unknown action.');
    if (typeof body.id !== 'string' || !UUID.test(body.id)) throw new Error('Choose a customer or a used step first.');
    reason = reasonFrom(body.reason);
  } catch (error) { return fail(error instanceof Error ? error.message : 'Invalid request.', 400); }
  if (body.action === 'restore') {
    const { error } = await supabaseAdmin.rpc('correct_welcome_delivery', { p_actor: actor.email, p_reason: reason, p_id: body.id });
    return error ? fail('Only a used step can be given back. For an order still on its way, cancel the order instead.', 409) : NextResponse.json({ ok: true });
  }
  const { error } = await supabaseAdmin.rpc('allow_welcome_device', { p_actor: actor.email, p_reason: reason, p_customer: body.id });
  return error ? fail('There is nothing to allow for this customer.', 409) : NextResponse.json({ ok: true });
}
