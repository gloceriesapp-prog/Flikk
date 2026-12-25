import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { APP_CONTENT_SELECT } from '@/lib/appContentValidation';
import {
  readSpotlightCards,
  writeSpotlightCardsToCopy,
} from '../../../../../../packages/home-content/spotlightCards.js';

export const dynamic = 'force-dynamic';

const BUILT_IN_TABS = [
  { id: 'meat', name: 'Meat' },
  { id: 'grocery', name: 'Grocery' },
  { id: 'fresh', name: 'Fruit & Veg' },
  { id: 'festivals', name: 'Festivals' },
];

interface CategoryOptionRow {
  id: string;
  name: string;
  image_url: string | null;
  is_active: boolean;
}

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  const [contentRes, categoriesRes, subRes, tabsRes, sectionsRes, pinsRes] = await Promise.all([
    supabaseAdmin.from('app_content').select(APP_CONTENT_SELECT).eq('id', true).maybeSingle(),
    supabaseAdmin
      .from('categories')
      .select('id, name, image_url, is_active')
      .eq('is_active', true)
      .order('name', { ascending: true }),
    supabaseAdmin.from('sub_categories').select('id, category_id, name').eq('is_active', true).order('name'),
    supabaseAdmin.from('home_tabs').select('id, name').order('sort_order'),
    supabaseAdmin.from('home_sections').select('key, title').order('sort_index'),
    supabaseAdmin.from('home_section_products').select('section_key'),
  ]);

  if (contentRes.error) {
    console.error('Spotlight cards load failed', { code: contentRes.error.code });
    return NextResponse.json({ error: 'Could not load spotlight cards.' }, { status: 500 });
  }

  const copy =
    contentRes.data?.copy && typeof contentRes.data.copy === 'object' && !Array.isArray(contentRes.data.copy)
      ? (contentRes.data.copy as Record<string, string>)
      : {};

  const state = readSpotlightCards(copy);
  const categories = ((categoriesRes.data ?? []) as CategoryOptionRow[]).map((row) => ({
    id: row.id,
    name: row.name,
    imageUrl: row.image_url ?? null,
  }));

  const categoryNames = new Map(categories.map((row) => [row.id, row.name]));
  const subcategories = ((subRes.data ?? []) as { id: string; category_id: string; name: string }[])
    .filter((row) => categoryNames.has(row.category_id))
    .map((row) => ({ id: row.id, categoryId: row.category_id, label: `${categoryNames.get(row.category_id)} / ${row.name}` }));
  const pins = (pinsRes.data ?? []) as { section_key: string }[];
  const sections = ((sectionsRes.data ?? []) as { key: string; title: string | null }[])
    .map((row) => ({ key: row.key, title: row.title ?? row.key, products: pins.filter((pin) => pin.section_key === row.key).length }));

  return NextResponse.json(
    {
      ...state,
      subcategories,
      // Built-in tabs have no home_tabs row, so they are linked by content key.
      tabs: [...BUILT_IN_TABS, ...((tabsRes.data ?? []) as { id: string; name: string }[])],
      sections,
      updatedAt: contentRes.data?.updated_at ?? null,
      categories,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function PUT(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const { data: current, error: loadErr } = await supabaseAdmin
    .from('app_content')
    .select('copy, updated_at')
    .eq('id', true)
    .maybeSingle();
  if (loadErr) {
    console.error('Spotlight cards pre-read failed', { code: loadErr.code });
    return NextResponse.json({ error: 'Could not read current app content.' }, { status: 500 });
  }

  const revision = request.headers.get('X-Content-Revision');
  if (
    revision !== null &&
    revision !== 'new' &&
    current?.updated_at &&
    revision !== current.updated_at
  ) {
    return NextResponse.json(
      { error: 'Spotlight cards or app content changed in another tab. Reload before saving.' },
      { status: 409 },
    );
  }

  let nextCopy: Record<string, string>;
  let config;
  try {
    const result = writeSpotlightCardsToCopy(
      current?.copy as Record<string, unknown> | null,
      body,
    );
    nextCopy = result.copy;
    config = result.config;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Invalid spotlight cards input.' },
      { status: 400 },
    );
  }

  if (new TextEncoder().encode(JSON.stringify(nextCopy)).length >= 60_000) {
    return NextResponse.json({ error: 'App content copy budget exceeded.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const write = current
    ? supabaseAdmin
        .from('app_content')
        .update({ copy: nextCopy, updated_at: now, updated_by: actor.id })
        .eq('id', true)
        .eq('updated_at', current.updated_at)
    : supabaseAdmin
        .from('app_content')
        .insert({ id: true, copy: nextCopy, about_title: 'About Gloceries', about_body: '', updated_at: now, updated_by: actor.id });

  const { data: saved, error: saveErr } = await write.select('updated_at').maybeSingle();
  if (!saveErr && !saved) {
    return NextResponse.json(
      { error: 'App content changed while saving. Reload and try again.' },
      { status: 409 },
    );
  }
  if (saveErr) {
    console.error('Spotlight cards save failed', { code: saveErr.code });
    return NextResponse.json({ error: 'Could not save spotlight cards.' }, { status: 500 });
  }

  return NextResponse.json({
    configured: true,
    ...config,
    updatedAt: saved?.updated_at ?? now,
  });
}
