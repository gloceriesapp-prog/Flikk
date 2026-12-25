// Feature flags / kill switches (platform_settings, migration 20261224090000).
// The backend reads them on every request that needs one, and sends them to the
// apps in GET /app-config. Every change goes through admin_set_feature_flag,
// which needs a reason and records it in admin_control_audit.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { adminRpcErrorResponse } from '@/lib/orders/adminActor';
import { FLAGS } from '@/lib/featureFlags';

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const [settings, audit] = await Promise.all([
    supabaseAdmin.from('platform_settings').select(FLAGS.map((f) => f.column).join(', ')).limit(1).single(),
    supabaseAdmin.from('admin_control_audit').select('id, target_id, detail, admin_email, created_at')
      .eq('action', 'feature_flag_update').order('created_at', { ascending: false }).limit(30),
  ]);
  if (settings.error || audit.error) {
    return NextResponse.json({ error: 'Could not load the feature flags. Apply migration 20261224090000 if this is a new database.' }, { status: 500 });
  }
  const row = settings.data as unknown as Record<string, boolean>;
  return NextResponse.json({
    flags: Object.fromEntries(FLAGS.map((f) => [f.key, row[f.column]])),
    history: (audit.data ?? []).map((a) => ({ id: a.id, flag: a.target_id, detail: a.detail, adminEmail: a.admin_email, createdAt: a.created_at })),
  });
}

export async function PATCH(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { flag?: unknown; enabled?: unknown; reason?: unknown } | null;
  if (typeof body?.enabled !== 'boolean' || typeof body.reason !== 'string' || !FLAGS.some((f) => f.key === body.flag)) {
    return NextResponse.json({ error: 'Choose a flag, on or off, and give a reason.' }, { status: 400 });
  }
  const { error } = await supabaseAdmin.rpc('admin_set_feature_flag', {
    p_flag: body.flag, p_enabled: body.enabled, p_reason: body.reason, p_admin_email: actor.email,
  });
  if (error) return adminRpcErrorResponse(error) ?? NextResponse.json({ error: 'Could not change the flag.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
