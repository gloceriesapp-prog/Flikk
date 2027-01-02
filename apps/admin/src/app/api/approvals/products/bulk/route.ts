// New products waiting for approval, a page at a time, and approve/reject for
// many at once. Each one is checked again in the database, so one that fails is
// reported and the rest still go through.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { reviewProduct } from '@/lib/productReview';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { mapRowToProduct, productColumns, type ProductRow } from '@/lib/supabase/products';
import { withQuickTabScope } from '@/lib/supabase/quickTabScope';

const PAGE_SIZE = 50;
const MAX_IDS = 100;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const params = new URL(request.url).searchParams;
  const page = Math.max(0, Math.trunc(Number(params.get('page')) || 0));
  const store = params.get('store') ?? '';
  const category = params.get('category') ?? '';
  const editor = params.get('editor') ?? '';
  try {
    const [list, categories, editors] = await Promise.all([
      withQuickTabScope(scoped => {
        let query = supabaseAdmin.from('products').select(productColumns(scoped), { count: 'exact' }).eq('approval_status', 'pending');
        if (UUID.test(store)) query = query.eq('store_id', store);
        if (category) query = query.eq('category', category);
        if (editor) query = query.eq('submitted_by', editor);
        return query.order('created_at', { ascending: false }).order('id').range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
      }),
      supabaseAdmin.from('categories').select('name').order('sort_order'),
      supabaseAdmin.from('catalogue_editors').select('email').order('email'),
    ]);
    if (list.error) throw list.error;
    const products = (list.data as unknown as ProductRow[]).map(mapRowToProduct);
    if (products.length) {
      const { data } = await supabaseAdmin.from('products').select('id, submitted_by').in('id', products.map(p => p.id));
      const by = new Map((data ?? []).map(row => [row.id as string, row.submitted_by as string | null]));
      for (const product of products) product.submittedBy = by.get(product.id) ?? null;
      // Mark sizes still carrying the default stock; a changed count is real.
      const marked = await supabaseAdmin.from('product_stock_defaults').select('variant_id, stock, product_variants!inner(product_id)')
        .in('product_variants.product_id', products.map(p => p.id));
      const stock = new Map((marked.data ?? []).map(row => [row.variant_id as string, row.stock as number]));
      for (const variant of products.flatMap(p => p.variants)) {
        if (variant.id && stock.has(variant.id)) variant.stockDefaulted = variant.stockQuantity === stock.get(variant.id);
      }
    }
    return NextResponse.json({
      products,
      total: list.count ?? 0,
      pageSize: PAGE_SIZE,
      categories: (categories.data ?? []).map(row => row.name as string),
      editors: (editors.data ?? []).map(row => row.email as string),
    });
  } catch (err) {
    console.error('Pending products load failed', err);
    return NextResponse.json({ error: 'Could not load pending products.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { ids?: unknown; decision?: unknown; reason?: unknown } | null;
  const fail = (error: string) => NextResponse.json({ error }, { status: 400 });
  const ids = Array.isArray(body?.ids) ? [...new Set(body.ids)] : [];
  if (!ids.length || ids.length > MAX_IDS || !ids.every((id): id is string => typeof id === 'string' && UUID.test(id))) {
    return fail(`Choose 1 to ${MAX_IDS} products.`);
  }
  if (body?.decision !== 'approve' && body?.decision !== 'reject') return fail('Choose approve or reject.');
  const approve = body.decision === 'approve';
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (!approve && (!reason || reason.length > 500)) return fail('Give a reason for rejecting (up to 500 characters).');

  const results: { id: string; problem: string | null }[] = [];
  for (const id of ids) {
    try {
      results.push({ id, problem: await reviewProduct(id, approve, approve ? null : reason, actor.email) });
    } catch (err) {
      results.push({ id, problem: err instanceof Error ? err.message : 'Could not update this product.' });
    }
  }
  return NextResponse.json({ results });
}
