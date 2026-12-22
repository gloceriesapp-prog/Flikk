// Replace one tab's products, in show order (max 7, set_area_shelf_products).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { productIds } from '@/lib/areaShelf';

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const { error } = await supabaseAdmin.rpc('set_area_shelf_products', { p_tab: id, p_products: productIds(body?.productIds) });
    if (error) throw new Error('Could not save the products.');
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
