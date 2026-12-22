// Add a category tab to "Bestsellers in your area" (goes to the end).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { imageUrl, tabName } from '@/lib/areaShelf';

export async function POST(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    const { data: last } = await supabaseAdmin.from('area_shelf_tabs').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await supabaseAdmin.from('area_shelf_tabs')
      .insert({ name: tabName(body?.name), image_url: imageUrl(body?.imageUrl), sort_order: (last?.sort_order ?? -1) + 1 }).select('id').single();
    if (error) throw new Error('Could not add the tab.');
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
