// Per-product Kannada title and search aliases (customer app shows the title
// when Kannada is on; aliases help Kanglish/Kannada search). Saved through
// save_localization_batch as a human edit, which machine batches never
// overwrite (migration 20261209100000).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { parseKannadaInput } from '@/lib/kannadaName';

type Row = { translated: { name?: string } | null; synonyms: string[] | null; revision: number; origin?: string; source: { name?: string } | null };

async function load(id: string) {
  const [{ data: product, error: productError }, { data: row, error }] = await Promise.all([
    supabaseAdmin.from('products').select('name').eq('id', id).maybeSingle(),
    supabaseAdmin.from('localization_translations').select('translated,synonyms,revision,origin,source')
      .eq('entity', 'product').eq('entity_id', id).eq('locale', 'kn').maybeSingle<Row>(),
  ]);
  if (productError || error) throw new Error('Could not load the Kannada name.');
  return { product, row };
}

export async function GET(_request: Request, context: RouteContext<'/api/products/[id]/kannada'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await context.params;
  try {
    const { product, row } = await load(id);
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    return NextResponse.json({
      name: row?.translated?.name ?? '', aliases: row?.synonyms ?? [], revision: row?.revision ?? 0,
      origin: row?.origin ?? null, stale: !!row && row.source?.name !== product.name,
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not load.' }, { status: 503 });
  }
}

export async function PUT(request: Request, context: RouteContext<'/api/products/[id]/kannada'>) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await context.params;
  const input = parseKannadaInput(await request.json().catch(() => null));
  if ('error' in input) return NextResponse.json({ error: input.error }, { status: 400 });
  const { product } = await load(id).catch(() => ({ product: null }));
  if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  const { error } = await supabaseAdmin.rpc('save_localization_batch', {
    p_actor: actor.email,
    p_records: [{
      entity: 'product', entityId: id, locale: 'kn', source: { name: product.name }, text: { name: input.name },
      synonyms: input.aliases, status: 'published', nativeReviewed: false, origin: 'human', expectedRevision: input.revision,
    }],
  });
  if (error) {
    const conflict = error.code === 'P0431';
    return NextResponse.json({ error: conflict ? 'Changed meanwhile. Reload and try again.' : 'Could not save the Kannada name.' }, { status: conflict ? 409 : 503 });
  }
  return NextResponse.json({ ok: true });
}
