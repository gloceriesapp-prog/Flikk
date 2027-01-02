// Product list and Add product, with the service_role client (lib/supabase/
// admin.ts) behind requireAdmin. The save itself is shared with the catalogue
// site: packages/product-form/src/server/createProduct.ts.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { isHomeContentKey } from '@/lib/homeContent';
import { catalogueErrorStatus, resolveQuickTabCategory } from '@/lib/catalogueSave';
import { readAllRows } from '../../../../../../backend/src/lib/readAllRows';
import { createProductRecord } from '../../../../../../packages/product-form/src/server/createProduct';
import { productColumns, mapRowToProduct, type ProductRow } from '@/lib/supabase/products';
import { withQuickTabScope } from '@/lib/supabase/quickTabScope';

// Inventory/festival reads. Service role + admin check, not the browser anon
// client: RLS hides pending products' sizes and inactive stores from anon.
export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await withQuickTabScope(scoped => readAllRows((from, to) =>
    supabaseAdmin.from('products').select(productColumns(scoped)).order('name').order('id').range(from, to)));
  if (error) {
    console.error('Admin products read failed', error);
    return NextResponse.json({ error: 'Could not load products.' }, { status: 500 });
  }
  return NextResponse.json((data as unknown as ProductRow[]).map(mapRowToProduct));
}

// Sizes saved with the default stock, so approval can point them out.
async function recordStockDefaults(productId: string, sizes: unknown): Promise<void> {
  const wanted = (Array.isArray(sizes) ? sizes as { unitType?: string; quantity?: number; stockDefaulted?: boolean }[] : [])
    .filter((size) => size?.stockDefaulted === true);
  if (!wanted.length) return;
  const { data } = await supabaseAdmin.from('product_variants').select('id, unit_type, quantity, stock_quantity').eq('product_id', productId);
  const rows = (data ?? []).filter((v) => v.stock_quantity != null && wanted.some((w) => w.unitType === v.unit_type && Number(w.quantity) === Number(v.quantity)))
    .map((v) => ({ variant_id: v.id as string, stock: v.stock_quantity as number }));
  if (!rows.length) return;
  const { error } = await supabaseAdmin.from('product_stock_defaults').upsert(rows);
  if (error) console.error('Could not mark the default stock', error.code);
}

export async function POST(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = await request.json().catch(() => null);

  try {
    const quickTabKey: unknown = body?.quickTabKey;
    if (quickTabKey !== undefined && !isHomeContentKey(quickTabKey)) throw new Error('Choose a valid quick category.');
    // A founder adding a product here already is the approval. One filled from
    // pasted JSON waits in Approvals like any upload.
    const pasted = body?.fromPaste === true;
    const productId = await createProductRecord(supabaseAdmin, body, {
      approvalStatus: pasted ? 'pending' : 'approved',
      ...(pasted ? { submittedBy: actor.email } : {}),
      ...(quickTabKey !== undefined ? { quickTab: { key: quickTabKey, category: await resolveQuickTabCategory(quickTabKey) } } : {}),
    });

    await recordStockDefaults(productId, body?.variants);

    const { data, error: refetchError } = await withQuickTabScope(scoped => supabaseAdmin
      .from('products')
      .select(productColumns(scoped))
      .eq('id', productId)
      .single());
    if (refetchError) throw refetchError;

    return NextResponse.json(mapRowToProduct(data as unknown as ProductRow));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not add product.';
    return NextResponse.json({ error: message }, { status: catalogueErrorStatus(err) });
  }
}
