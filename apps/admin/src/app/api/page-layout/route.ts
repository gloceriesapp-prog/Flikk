import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { readPageLayout, writePageLayoutToCopy } from '../../../../../../packages/home-content/pageLayout.js';
import { savePageToCopy } from '../../../../../../packages/home-content/pageSave.js';
import { readSlidingBanners } from '../../../../../../packages/home-content/slidingBanners.js';

// One quick category page's card rows and block order (Page builder), and the
// "All" tab's block order (What's on Home). Both live in app_content.copy, saved
// with the same revision check as sliding banners.
export const dynamic = 'force-dynamic';

const readContent = () => supabaseAdmin.from('app_content').select('copy, updated_at').eq('id', true).maybeSingle();
const asCopy = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, string>) : {});
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function GET(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const screen = new URL(request.url).searchParams.get('screen') ?? '';
  const { data, error } = await readContent();
  if (error) return fail('Could not load the page layout.', 500);
  const copy = asCopy(data?.copy);
  return NextResponse.json({
    layout: readPageLayout(copy, screen) ?? { order: [], hidden: [] },
    rows: readSlidingBanners(copy).filter((row) => row.screen === screen),
    updatedAt: data?.updated_at ?? null,
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { screen?: unknown; layout?: unknown; rows?: unknown; updatedAt?: unknown } | null;
  const { data: current, error } = await readContent();
  if (error) return fail('Could not read current app content.', 500);
  const changed = () => fail('App content changed in another tab. Reload before saving.', 409);
  if (current?.updated_at && body?.updatedAt !== current.updated_at) return changed();

  let result: ReturnType<typeof savePageToCopy>;
  try {
    const screen = String(body?.screen ?? '');
    // "All" is What's on Home: it saves the order only and never the card rows.
    result = screen === 'all'
      ? { copy: writePageLayoutToCopy(asCopy(current?.copy), screen, body?.layout as never), rows: [] }
      : savePageToCopy(asCopy(current?.copy), screen, body?.layout as never, body?.rows as never); // validated inside
  } catch (err) {
    return fail(err instanceof Error ? err.message : 'Invalid page.', 400);
  }
  if (new TextEncoder().encode(JSON.stringify(result.copy)).length >= 60_000) return fail('There is no room for more cards. Remove some cards first.', 400);
  const now = new Date().toISOString();
  const write = current
    ? supabaseAdmin.from('app_content').update({ copy: result.copy, updated_at: now, updated_by: actor.id }).eq('id', true).eq('updated_at', current.updated_at)
    : supabaseAdmin.from('app_content').insert({ id: true, copy: result.copy, about_title: 'About Gloceries', about_body: '', updated_at: now, updated_by: actor.id });
  const { data: saved, error: saveError } = await write.select('updated_at').maybeSingle();
  if (saveError) return fail('Could not save the page layout.', 500);
  if (!saved) return changed();
  return NextResponse.json({ rows: result.rows, updatedAt: saved.updated_at });
}
