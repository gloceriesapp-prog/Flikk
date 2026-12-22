// Edit (name, picture, on/off, position) or delete one tab.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { imageUrl, tabName } from '@/lib/areaShelf';

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const update: Record<string, unknown> = {};
    if (body?.name !== undefined) update.name = tabName(body.name);
    if (body?.imageUrl !== undefined) update.image_url = imageUrl(body.imageUrl);
    if (body?.isActive !== undefined) { if (typeof body.isActive !== 'boolean') throw new Error('Choose on or off.'); update.is_active = body.isActive; }
    if (body?.sortOrder !== undefined) { if (!Number.isInteger(body.sortOrder)) throw new Error('Invalid position.'); update.sort_order = body.sortOrder; }
    const { error } = await supabaseAdmin.from('area_shelf_tabs').update(update).eq('id', id);
    if (error) throw new Error('Could not save the tab.');
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await context.params;
  const { error } = await supabaseAdmin.from('area_shelf_tabs').delete().eq('id', id);
  if (error) return NextResponse.json({ error: 'Could not delete the tab.' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
