import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { UUID_PATTERN, cleanText, dealZoneFailed } from '../shared';

export async function GET(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  const url = new URL(request.url);
  const q = (url.searchParams.get('q') ?? '').trim();
  const discountedOnly = url.searchParams.get('discounted') === '1';

  let query = supabaseAdmin
    .from('products')
    .select('id, name, price, original_price, image_url, store_id')
    .eq('approval_status', 'approved')
    .eq('customer_visible', true)
    .order('name', { ascending: true })
    .limit(40);

  if (q.length >= 2) {
    query = query.ilike('name', `%${q.replace(/[%_]/g, '')}%`);
  }
  if (discountedOnly) {
    query = query.not('original_price', 'is', null);
  }

  const { data, error } = await query;
  if (error) return dealZoneFailed('search products', error);

  const products = (data ?? [])
    .filter((row) => !discountedOnly || (row.original_price !== null && Number(row.original_price) > Number(row.price)))
    .map((row) => ({
      id: row.id as string,
      name: row.name as string,
      price: Number(row.price),
      originalPrice: row.original_price === null ? null : Number(row.original_price),
      imageUrl: (row.image_url as string | null) ?? null,
      storeId: (row.store_id as string | null) ?? null,
    }));

  return NextResponse.json({ products });
}

export async function PUT(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as {
    sectionId?: unknown;
    items?: Array<{ productId?: unknown; priceHighlight?: unknown; promoTag?: unknown }>;
  } | null;

  const sectionId = typeof body?.sectionId === 'string' ? body.sectionId : '';
  if (!UUID_PATTERN.test(sectionId)) {
    return NextResponse.json({ error: 'Invalid section id.' }, { status: 400 });
  }
  if (!Array.isArray(body?.items)) {
    return NextResponse.json({ error: 'Items list is required.' }, { status: 400 });
  }
  if (body.items.length > 100) {
    return NextResponse.json({ error: 'A section can hold at most 100 curated products.' }, { status: 400 });
  }

  const payload: Array<{ product_id: string; price_highlight: boolean; promo_tag: string | null }> = [];
  for (const item of body.items) {
    const productId = typeof item?.productId === 'string' ? item.productId : '';
    if (!UUID_PATTERN.test(productId)) {
      return NextResponse.json({ error: 'Every item must have a valid product id.' }, { status: 400 });
    }
    payload.push({
      product_id: productId,
      price_highlight: Boolean(item?.priceHighlight),
      promo_tag: cleanText(item?.promoTag, 40),
    });
  }

  const { error } = await supabaseAdmin.rpc('admin_set_deal_zone_section_products', {
    p_section_id: sectionId,
    p_items: payload,
  });
  if (error) return dealZoneFailed('save section products', error);
  return NextResponse.json({ ok: true, count: payload.length });
}
