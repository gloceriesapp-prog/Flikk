// Show or hide one product in the customer app while the catalogue scope is
// on: it adds or removes the product from customer_catalogue_selection, then
// touches customer_visible so the products trigger recomputes it (a product
// still needs a photo and a price above 0 to go live).

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export async function POST(request: Request, ctx: RouteContext<'/api/products/[id]/visibility'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  if (typeof body?.visible !== 'boolean') return NextResponse.json({ error: 'visible must be true or false.' }, { status: 400 });

  const { data: scope, error: scopeError } = await supabaseAdmin.from('customer_catalogue_scope').select('enabled').maybeSingle();
  if (scopeError) return NextResponse.json({ error: scopeError.message }, { status: 500 });
  if (!scope?.enabled) return NextResponse.json({ error: 'Every product is live because the catalogue scope is off.' }, { status: 409 });

  const selection = supabaseAdmin.from('customer_catalogue_selection');
  const { error } = body.visible
    ? await selection.upsert({ product_id: id }, { onConflict: 'product_id', ignoreDuplicates: true })
    : await selection.delete().eq('product_id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data, error: updateError } = await supabaseAdmin
    .from('products').update({ customer_visible: true }).eq('id', id).select('customer_visible').maybeSingle();
  if (updateError) return NextResponse.json({ error: updateError.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  return NextResponse.json({ customerVisible: data.customer_visible });
}
