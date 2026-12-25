import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { readSlidingBanners, writeSlidingBannersToCopy } from '../../../../../../packages/home-content/slidingBanners.js';

export const dynamic = 'force-dynamic';

const readContent = () => supabaseAdmin.from('app_content').select('copy, updated_at').eq('id', true).maybeSingle();
const asCopy = (value: unknown) => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, string>) : {});

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await readContent();
  if (error) return NextResponse.json({ error: 'Could not load the banners.' }, { status: 500 });
  return NextResponse.json({ rows: readSlidingBanners(asCopy(data?.copy)), updatedAt: data?.updated_at ?? null }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body: unknown = await request.json().catch(() => null);
  const { data: current, error } = await readContent();
  if (error) return NextResponse.json({ error: 'Could not read current app content.' }, { status: 500 });
  const revision = request.headers.get('X-Content-Revision');
  const changed = NextResponse.json({ error: 'App content changed in another tab. Reload before saving.' }, { status: 409 });
  if (revision && revision !== 'new' && current?.updated_at && revision !== current.updated_at) return changed;

  let result;
  try {
    result = writeSlidingBannersToCopy(asCopy(current?.copy), (body as { rows?: unknown } | null)?.rows);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid rows.' }, { status: 400 });
  }
  if (new TextEncoder().encode(JSON.stringify(result.copy)).length >= 60_000) {
    return NextResponse.json({ error: 'App content copy budget exceeded.' }, { status: 400 });
  }
  const now = new Date().toISOString();
  const write = current
    ? supabaseAdmin.from('app_content').update({ copy: result.copy, updated_at: now, updated_by: actor.id }).eq('id', true).eq('updated_at', current.updated_at)
    : supabaseAdmin.from('app_content').insert({ id: true, copy: result.copy, about_title: 'About Gloceries', about_body: '', updated_at: now, updated_by: actor.id });
  const { data: saved, error: saveError } = await write.select('updated_at').maybeSingle();
  if (saveError) return NextResponse.json({ error: 'Could not save the banners.' }, { status: 500 });
  if (!saved) return changed;
  return NextResponse.json({ rows: result.rows, updatedAt: saved.updated_at });
}
