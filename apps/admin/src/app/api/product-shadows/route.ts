// Master switch for every product's contact shadow in the customer app
// (app_content.product_shadows_enabled, served by GET /app-config). A design
// kill switch: it applies at once, no publish step. updated_by / updated_at
// on the singleton record who changed it last.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await supabaseAdmin.from('app_content').select('product_shadows_enabled, updated_at').eq('id', true).maybeSingle();
  if (error) return NextResponse.json({ error: 'Product shadows need migration 20261212090000.' }, { status: 503 });
  return NextResponse.json({ enabled: data?.product_shadows_enabled !== false, updatedAt: data?.updated_at ?? null });
}

export async function PUT(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { enabled?: unknown } | null;
  if (typeof body?.enabled !== 'boolean') return NextResponse.json({ error: 'enabled must be true or false.' }, { status: 400 });
  const { data, error } = await supabaseAdmin.from('app_content')
    .update({ product_shadows_enabled: body.enabled, updated_at: new Date().toISOString(), updated_by: actor.id })
    .eq('id', true).select('product_shadows_enabled, updated_at').maybeSingle();
  if (error || !data) return NextResponse.json({ error: 'Could not change product shadows. Please try again.' }, { status: 500 });
  return NextResponse.json({ enabled: data.product_shadows_enabled, updatedAt: data.updated_at });
}
