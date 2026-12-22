// "Bestsellers in your area": the whole section (title, on/off, tabs with
// their picked product ids). PATCH changes the title or switches it on/off.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { shelfTitle, type AreaShelf } from '@/lib/areaShelf';

type TabRow = { id: string; name: string; image_url: string | null; is_active: boolean; sort_order: number; area_shelf_products: { product_id: string; sort_order: number }[] };

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const [shelf, tabs] = await Promise.all([
    supabaseAdmin.from('area_shelf').select('title, enabled').eq('id', 1).maybeSingle(),
    supabaseAdmin.from('area_shelf_tabs').select('id, name, image_url, is_active, sort_order, area_shelf_products(product_id, sort_order)').order('sort_order').order('created_at'),
  ]);
  if (shelf.error || tabs.error) return NextResponse.json({ error: 'Could not load the section.' }, { status: 500 });
  const body: AreaShelf = {
    title: shelf.data?.title ?? 'Bestsellers in your area', enabled: shelf.data?.enabled ?? false,
    tabs: ((tabs.data ?? []) as TabRow[]).map((t) => ({ id: t.id, name: t.name, imageUrl: t.image_url, isActive: t.is_active, sortOrder: t.sort_order,
      productIds: [...t.area_shelf_products].sort((a, b) => a.sort_order - b.sort_order).map((p) => p.product_id) })),
  };
  return NextResponse.json(body, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function PATCH(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body?.title !== undefined) update.title = shelfTitle(body.title);
    if (body?.enabled !== undefined) {
      if (typeof body.enabled !== 'boolean') throw new Error('Choose on or off.');
      update.enabled = body.enabled;
    }
    const { error } = await supabaseAdmin.from('area_shelf').upsert({ id: 1, ...update });
    if (error) throw new Error('Could not save the section.');
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
