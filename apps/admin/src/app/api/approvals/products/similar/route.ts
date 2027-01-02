// Products already listed under the same or a similar name as the ones in
// review. Matching is done by similar_products() (migration 20261231100000).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import type { Match, MatchTier } from '@/lib/productDuplicates';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { mapRowToProduct, productColumns, type ProductRow } from '@/lib/supabase/products';
import { withQuickTabScope } from '@/lib/supabase/quickTabScope';
import type { Product } from '@/lib/types';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const ids = (new URL(request.url).searchParams.get('ids') ?? '').split(',').filter(id => UUID.test(id)).slice(0, 50);
  if (!ids.length) return NextResponse.json({ matches: {} });
  try {
    const found = await supabaseAdmin.rpc('similar_products', { p_ids: ids });
    // The page keeps working before the database update, without warnings.
    if (found.error?.code === 'PGRST202') return NextResponse.json({ matches: {}, unavailable: true });
    if (found.error) throw found.error;
    const rows = found.data as { product_id: string; match_id: string; tier: MatchTier; score: number }[];
    const matchIds = [...new Set(rows.map(row => row.match_id))];
    const products = new Map<string, Product>();
    for (let from = 0; from < matchIds.length; from += 100) {
      const chunk = matchIds.slice(from, from + 100);
      const list = await withQuickTabScope(scoped => supabaseAdmin.from('products').select(productColumns(scoped)).in('id', chunk));
      if (list.error) throw list.error;
      for (const row of list.data as unknown as ProductRow[]) products.set(row.id, mapRowToProduct(row));
    }
    const order: MatchTier[] = ['same', 'similar', 'word'];
    const matches: Record<string, Match<Product>[]> = {};
    for (const row of [...rows].sort((a, b) => order.indexOf(a.tier) - order.indexOf(b.tier) || b.score - a.score)) {
      const product = products.get(row.match_id);
      if (product) (matches[row.product_id] ??= []).push({ tier: row.tier, product });
    }
    return NextResponse.json({ matches });
  } catch (err) {
    console.error('Similar products load failed', err);
    return NextResponse.json({ error: 'Could not check for products already listed.' }, { status: 500 });
  }
}
