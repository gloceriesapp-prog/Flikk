// Shows one phone number in full: the affiliate's own, or a customer they
// brought. Every reveal is written to admin_audit_log (DPDP accountability).
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { isUuid } from '@/lib/orders/adminActor';

export async function POST(request: Request, ctx: RouteContext<'/api/affiliates/[id]/reveal'>) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  let body: { userId?: unknown };
  try { body = await request.json(); } catch { body = {}; }
  const userId = typeof body.userId === 'string' && isUuid(body.userId) ? body.userId : null;

  try {
    let phone: string | null = null;
    if (userId) {
      // Only customers attributed to THIS affiliate can be revealed here.
      const { data, error } = await supabaseAdmin
        .from('affiliate_attributions').select('users(phone)').eq('affiliate_id', id).eq('user_id', userId).maybeSingle();
      if (error) throw error;
      phone = (data?.users as unknown as { phone: string | null } | null)?.phone ?? null;
    } else {
      const { data, error } = await supabaseAdmin.from('affiliates').select('phone').eq('id', id).maybeSingle();
      if (error) throw error;
      phone = data?.phone ?? null;
    }
    if (!phone) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    const { error: logError } = await supabaseAdmin.from('admin_audit_log').insert({
      actor: actor.email, action: 'reveal_phone', target_type: userId ? 'affiliate_customer' : 'affiliate', target_id: userId ?? id, details: { affiliate_id: id },
    });
    if (logError) throw logError; // no audit row, no reveal
    return NextResponse.json({ phone }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not reveal.' }, { status: 500 });
  }
}
