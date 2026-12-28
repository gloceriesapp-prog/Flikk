// Product list and Add product, with the service_role client (lib/supabase/
// admin.ts) behind requireAdmin. The save itself is shared with the catalogue
// site: packages/product-form/src/server/createProduct.ts.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { isHomeContentKey } from '@/lib/homeContent';
import { catalogueErrorStatus, resolveQuickTabCategory } from '@/lib/catalogueSave';
import { createProductRecord } from '../../../../../../packages/product-form/src/server/createProduct';
import { productColumns, mapRowToProduct, type ProductRow } from '@/lib/supabase/products';
import { withQuickTabScope } from '@/lib/supabase/quickTabScope';

// Inventory/festival reads. Service role + admin check, not the browser anon
// client: RLS hides pending products' sizes and inactive stores from anon.
export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await withQuickTabScope(scoped =>
    supabaseAdmin.from('products').select(productColumns(scoped)).order('name'));
  if (error) {
    console.error('Admin products read failed', error);
    return NextResponse.json({ error: 'Could not load products.' }, { status: 500 });
  }
  return NextResponse.json((data as unknown as ProductRow[]).map(mapRowToProduct));
}

export async function POST(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = await request.json().catch(() => null);

  try {
    const quickTabKey: unknown = body?.quickTabKey;
    if (quickTabKey !== undefined && !isHomeContentKey(quickTabKey)) throw new Error('Choose a valid quick category.');
    // A founder adding a product here already is the approval.
    const productId = await createProductRecord(supabaseAdmin, body, {
      approvalStatus: 'approved',
      ...(quickTabKey !== undefined ? { quickTab: { key: quickTabKey, category: await resolveQuickTabCategory(quickTabKey) } } : {}),
    });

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
