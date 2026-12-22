// Sell this product in more stores — copy_product_to_stores (migration
// 20261213120000). Each store gets its own product row (same details,
// prices, packs, flavours) with stock 0 until that store's stock is set.
// A store that already has a product of that name is skipped and reported.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { isUuid } from '@/lib/orders/adminActor';

export interface StoreCopyResult {
  created: { storeId: string; productId: string }[];
  skipped: { storeId: string; reason: 'already_here' | 'store_not_found' | 'same_name_exists' }[];
}

export async function POST(request: Request, ctx: RouteContext<'/api/products/[id]/stores'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => null)) as { storeIds?: unknown } | null;
  const storeIds = Array.isArray(body?.storeIds) ? body.storeIds : [];
  if (!isUuid(id) || storeIds.length < 1 || storeIds.length > 50 || !storeIds.every(isUuid)) {
    return NextResponse.json({ error: 'Choose 1 to 50 stores.' }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin.rpc('copy_product_to_stores', { p_product: id, p_stores: storeIds });
  if (error) {
    if (error.code === 'P0404') return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    console.error('Copy product to stores failed', { code: error.code });
    return NextResponse.json({ error: 'Could not add the product to those stores.' }, { status: 500 });
  }
  const raw = data as { created: { store_id: string; product_id: string }[]; skipped: { store_id: string; reason: StoreCopyResult['skipped'][number]['reason'] }[] };
  const result: StoreCopyResult = {
    created: raw.created.map(c => ({ storeId: c.store_id, productId: c.product_id })),
    skipped: raw.skipped.map(s => ({ storeId: s.store_id, reason: s.reason })),
  };
  return NextResponse.json(result);
}
