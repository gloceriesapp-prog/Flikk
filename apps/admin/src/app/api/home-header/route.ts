// Home header colours and artwork (app_content.copy home.headerTheme.*), read by
// the customer app's header and the welcome panel under it.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { readHeaderTheme, writeHeaderThemeToCopy } from '../../../../../../packages/home-content/headerTheme.js';

export const dynamic = 'force-dynamic';
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const current = () => supabaseAdmin.from('app_content').select('copy, updated_at').eq('id', true).maybeSingle();

export async function GET() {
  const { denied } = await requireAdmin(); if (denied) return denied;
  const { data, error } = await current();
  if (error) return fail('Could not load the header settings.', 500);
  return NextResponse.json({ theme: readHeaderTheme(data?.copy), revision: data?.updated_at ?? null }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(request: Request) {
  const { actor, denied } = await requireAdmin(); if (denied) return denied;
  const body = await request.json().catch(() => null) as { theme?: unknown; revision?: string | null } | null;
  if (!body) return fail('Invalid request body.', 400);
  const { data, error } = await current();
  if (error) return fail('Could not read the current settings.', 500);
  if (!data) return fail('Save App copy & contacts once before changing the header.', 409);
  if (body.revision !== data.updated_at) return fail('App content changed in another tab. Reload before saving.', 409);
  let next;
  try { next = writeHeaderThemeToCopy(data.copy, body.theme); } catch (err) { return fail(err instanceof Error ? err.message : 'Invalid header settings.', 400); }
  const saved = await supabaseAdmin.from('app_content').update({ copy: next.copy, updated_at: new Date().toISOString(), updated_by: actor.id })
    .eq('id', true).eq('updated_at', data.updated_at).select('updated_at').maybeSingle();
  if (saved.error) return fail('Could not save the header settings.', 500);
  if (!saved.data) return fail('App content changed while saving. Reload and try again.', 409);
  return NextResponse.json({ theme: next.theme, revision: saved.data.updated_at });
}
