// The website home layout (app_content.web_home): which sections show, in what
// order, for laptops and phones. The website reads it through the backend's
// GET /app-config/web-home. Service-role client.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { readWebHome, validateWebHome } from '../../../../../../packages/home-content/webHome.js';

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const [content, categories] = await Promise.all([
    supabaseAdmin.from('app_content').select('web_home').eq('id', true).maybeSingle(),
    supabaseAdmin.from('categories').select('id, name').order('name'),
  ]);
  if (content.error || categories.error) {
    console.error('Website home load failed', { code: content.error?.code ?? categories.error?.code });
    return NextResponse.json({ error: 'Could not load the website layout. Check that the latest database migration is applied.' }, { status: 500 });
  }
  return NextResponse.json({ layout: readWebHome(content.data?.web_home), categories: categories.data ?? [] });
}

export async function PUT(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  let layout;
  try {
    layout = validateWebHome(await request.json());
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Invalid layout.' }, { status: 400 });
  }
  const { error } = await supabaseAdmin.from('app_content')
    .upsert({ id: true, web_home: layout, updated_at: new Date().toISOString(), updated_by: actor.id });
  if (error) {
    console.error('Website home save failed', { code: error.code });
    return NextResponse.json({ error: 'Could not save the website layout. Please try again.' }, { status: 500 });
  }
  return NextResponse.json({ layout });
}
