// Server-side insert for a new Home tab — service_role client, same
// rationale as app/api/categories/route.ts's own note.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { HOME_TAB_SELECT, mapRowToHomeTab, type HomeTabRow } from '@/lib/supabase/homeTabs';
import { toHomeTabErrorMessage, toQuickCategoryPatch, toHomeTabRow, validateHomeTabInput, type HomeTabWriteInput } from '@/lib/homeTabValidation';
import { requireAdmin } from '@/lib/auth/requireAdmin';

// Admin must see disabled rows too; public RLS intentionally hides them.
export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await supabaseAdmin.from('home_tabs').select(HOME_TAB_SELECT).order('sort_order').order('name');
  if (error) return NextResponse.json({ error: 'Could not load Quick categories.' }, { status: 503 });
  return NextResponse.json((data ?? []).map(row => mapRowToHomeTab(row as unknown as HomeTabRow)), { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = await request.json();

  try {
    const input: Partial<HomeTabWriteInput> = body;
    validateHomeTabInput(input);

    const { data, error } = await supabaseAdmin.from('home_tabs').insert({ ...toHomeTabRow(input), ...toQuickCategoryPatch(input), ...('sectionId' in input ? { section_id: input.sectionId ?? null } : {}) }).select(HOME_TAB_SELECT).single();
    if (error) throw error;

    return NextResponse.json(mapRowToHomeTab(data as unknown as HomeTabRow));
  } catch (err) {
    return NextResponse.json({ error: toHomeTabErrorMessage(err, 'Could not add tab.') }, { status: 400 });
  }
}
