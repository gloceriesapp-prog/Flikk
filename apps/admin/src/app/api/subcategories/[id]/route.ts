// Server-side rename/delete for one sub-category — same service_role
// rationale as app/api/subcategories/route.ts's own note.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { SUB_CATEGORY_SELECT, mapRowToSubCategory, type SubCategoryRow } from '@/lib/supabase/subcategories';
import { toSubCategoryPatch } from '@/lib/subcategoryValidation';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export async function PATCH(request: Request, ctx: RouteContext<'/api/subcategories/[id]'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;

  try {
    const patch = toSubCategoryPatch(await request.json());

    const { data, error } = await supabaseAdmin
      .from('sub_categories')
      .update(patch)
      .eq('id', id)
      .select(SUB_CATEGORY_SELECT)
      .single();
    if (error) throw error;

    return NextResponse.json(mapRowToSubCategory(data as unknown as SubCategoryRow));
  } catch (err) {
    const duplicate = err && typeof err === 'object' && 'code' in err && err.code === '23505';
    const message = duplicate ? 'That sub-category already exists under this category.' : err instanceof Error ? err.message : 'Could not save changes.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(request: Request, ctx: RouteContext<'/api/subcategories/[id]'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;

  try {
    const { error } = await supabaseAdmin.from('sub_categories').delete().eq('id', id);
    // Products block the delete (migration 20261104140000) so they never
    // silently drop out of category browse.
    if (error?.code === '23503') return NextResponse.json({ error: 'This sub-category still has products. Move them to another sub-category (Products → Edit) first.' }, { status: 409 });
    if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not delete sub-category.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
