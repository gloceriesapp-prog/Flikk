// Server-side read/write for the app_content singleton (migration 100) —
// customer-facing legal links, support contacts, About text and UI copy.
// service_role client: the table has no client grants at all. Same
// "guaranteed singleton, no [id] sub-route" shape as delivery-settings.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { APP_CONTENT_SELECT, mapRowToAppContent, validateAppContentInput, type AppContentRow } from '@/lib/appContentValidation';
import { pickCopy } from '../../../../../../packages/home-content/managedCopy.js';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await supabaseAdmin.from('app_content').select(APP_CONTENT_SELECT).eq('id', true).maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not load app content.' }, { status: 500 });
  return NextResponse.json(mapRowToAppContent(data as AppContentRow | null));
}

export async function PUT(request: Request) {
  const { actor: user, denied } = await requireAdmin();
  if (denied) return denied;

  let row;
  try {
    row = validateAppContentInput(await request.json());
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid input.' }, { status: 400 });
  }

  // The section-heading editor shares this singleton with legal/support copy.
  // A revision fence prevents a stale editor from overwriting newer content.
  const revision = request.headers.get('X-Content-Revision');
  if (revision !== null && revision !== 'new' && (revision.length > 40 || !Number.isFinite(Date.parse(revision))))
    return NextResponse.json({ error: 'Send a valid content revision.' }, { status: 400 });
  // Settings owned by other admin pages are kept exactly as they are.
  const current = await supabaseAdmin.from('app_content').select('copy').eq('id', true).maybeSingle();
  if (current.error) return NextResponse.json({ error: 'Could not read current app content.' }, { status: 500 });
  row.copy = { ...row.copy, ...(pickCopy(current.data?.copy, true) as Record<string, string>) };
  const write = revision === null
    ? supabaseAdmin.from('app_content').upsert({ id: true, ...row, updated_at: new Date().toISOString(), updated_by: user.id })
    : revision === 'new'
      ? supabaseAdmin.from('app_content').insert({ id: true, ...row, updated_at: new Date().toISOString(), updated_by: user.id })
      : supabaseAdmin.from('app_content').update({ ...row, updated_at: new Date().toISOString(), updated_by: user.id }).eq('id', true).eq('updated_at', revision);
  const { data, error } = await write.select(APP_CONTENT_SELECT).maybeSingle();
  if (revision !== null && ((!error && !data) || error?.code === '23505'))
    return NextResponse.json({ error: 'App content changed in another editor. Reload before saving.' }, { status: 409 });
  if (error) {
    console.error('App content save failed', { code: error.code });
    return NextResponse.json({ error: 'Could not save app content. Please try again.' }, { status: 500 });
  }
  return NextResponse.json(mapRowToAppContent(data as AppContentRow));
}
