// Turn the contact shadow on or off for one or many products (bulk action and
// the edit page toggle). Admin edits apply directly, like every other admin
// product edit; partners cannot change it.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { ids?: unknown; enabled?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? body.ids : [];
  if (typeof body?.enabled !== 'boolean' || !ids.length || ids.length > 500 || !ids.every(id => typeof id === 'string' && UUID.test(id)))
    return NextResponse.json({ error: 'Send 1–500 product ids and enabled true/false.' }, { status: 400 });
  const { data, error } = await supabaseAdmin.from('products').update({ shadow_enabled: body.enabled }).in('id', ids).select('id');
  if (error) return NextResponse.json({ error: 'Could not change the shadow. Please try again.' }, { status: 500 });
  return NextResponse.json({ updated: (data ?? []).map(row => row.id) });
}
