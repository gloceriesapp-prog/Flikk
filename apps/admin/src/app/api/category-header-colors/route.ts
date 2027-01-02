import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { ALL_TAB_HEADER_ID, readTabHeaderColours, readTabHeaderSky, readTabHeaderText, writeTabHeaderColoursToCopy, writeTabHeaderSkyToCopy, writeTabHeaderTextToCopy } from '../../../../../../packages/home-content/tabHeaderColors.js';

export const dynamic = 'force-dynamic';

const readContent = () => supabaseAdmin.from('app_content').select('copy, updated_at').eq('id', true).maybeSingle();
const asCopy = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, string>) : {});

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const [content, tabs] = await Promise.all([readContent(), supabaseAdmin.from('home_tabs').select('id, name, is_active').order('sort_order')]);
  if (content.error || tabs.error) return NextResponse.json({ error: 'Could not load the categories.' }, { status: 500 });
  const copy = asCopy(content.data?.copy);
  const rows = [{ id: ALL_TAB_HEADER_ID, name: 'All', is_active: true }, ...(tabs.data ?? [])];
  return NextResponse.json({
    tabs: rows.map((tab) => ({ id: tab.id, name: tab.name, active: tab.is_active, colours: readTabHeaderColours(copy, tab.id) ?? [], text: readTabHeaderText(copy, tab.id), sky: readTabHeaderSky(copy, tab.id) ?? 'none' })),
    updatedAt: content.data?.updated_at ?? null,
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { colours?: unknown; text?: unknown; sky?: unknown } | null;
  const { data: current, error } = await readContent();
  if (error) return NextResponse.json({ error: 'Could not read current app content.' }, { status: 500 });
  const revision = request.headers.get('X-Content-Revision');
  const changed = NextResponse.json({ error: 'App content changed in another tab. Reload before saving.' }, { status: 409 });
  if (revision && current?.updated_at && revision !== current.updated_at) return changed;

  let copy;
  try {
    copy = writeTabHeaderColoursToCopy(asCopy(current?.copy), body?.colours);
    if (body?.text !== undefined) copy = writeTabHeaderTextToCopy(copy, body.text);
    if (body?.sky !== undefined) copy = writeTabHeaderSkyToCopy(copy, body.sky);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid colours.' }, { status: 400 });
  }
  if (new TextEncoder().encode(JSON.stringify(copy)).length >= 60_000) {
    return NextResponse.json({ error: 'App content copy budget exceeded.' }, { status: 400 });
  }
  const now = new Date().toISOString();
  const write = current
    ? supabaseAdmin.from('app_content').update({ copy, updated_at: now, updated_by: actor.id }).eq('id', true).eq('updated_at', current.updated_at)
    : supabaseAdmin.from('app_content').insert({ id: true, copy, about_title: 'About Gloceries', about_body: '', updated_at: now, updated_by: actor.id });
  const { data: saved, error: saveError } = await write.select('updated_at').maybeSingle();
  if (saveError) return NextResponse.json({ error: 'Could not save the colours.' }, { status: 500 });
  if (!saved) return changed;
  return NextResponse.json({ updatedAt: saved.updated_at });
}
