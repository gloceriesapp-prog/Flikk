import { withNewForYouSection } from '../../../../../../packages/home-content/newForYouSection.js';
import { FIXED_HOME_BLOCKS } from '../../../../../../packages/home-content/homeBlocks.js';
import { RECOMMENDED_SECTION_KEY, RECOMMENDED_SECTION_TITLE, withRecommendedSection } from '../../../../../../packages/home-content/recommendedSection.js';
// Server-side read/write for the home_sections layout config (migration 058)
// — the customer Home "All" tab's admin-controllable sections. Service-role
// client, auto-auth via middleware. GET lists every section ordered by
// sort_index with its hand-picked product ids; PUT takes the full list back
// and upserts it by `key` (reorder = rewrite sort_index for each row).
//
// We upsert on the natural key `key` rather than id so the admin UI never has
// to carry row ids around; a section the UI doesn't send is left untouched.
// Built-in keys belong to code; only founder-made sections (custom-xxxxxx,
// migration 20261027150000) are created (POST) and deleted (DELETE) here.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { acceptsPins, isCustomSection, supportsBand, newCustomSectionKey, parseSourceCategoryId, scheduleToIso } from '@/lib/homeSectionPins';
import { BAND_THEMES } from '../../../../../../packages/home-content/bandThemes.js';
import { defaultHomeProductLayout, supportsHomeBanner, isHomeProductLayout, type HomeProductLayout } from '../../../../../../packages/home-content/sectionLayout.js';

interface HomeSectionRow {
  key: string;
  title: string | null;
  subtitle: string | null;
  enabled: boolean;
  sort_index: number;
  bg_color: string | null;
  banner_image_url?: string | null;
  display_layout?: HomeProductLayout | null;
  is_custom?: boolean;
  source_category_id?: string | null;
  pinned_only: boolean;
  // Cards show the product's premium (Photoroom) photo when it has one.
  use_premium_images: boolean;
  starts_at: string | null;
  ends_at: string | null;
  // Designed band (migration 20261214150000): theme, else bg_color.
  band: boolean;
  band_theme: string | null;
  text_color: string | null;
  // Band "View All" fill (migration 20261216200000); white when null.
  view_all_color?: string | null;
}

const SELECT = 'key, title, subtitle, enabled, sort_index, bg_color, is_custom, pinned_only, use_premium_images, starts_at, ends_at, display_layout, banner_image_url, source_category_id, band, band_theme, text_color';
// False once Postgres reports view_all_color missing (migration not applied
// yet): the page keeps loading and saving everything else.
let viewAllColumn = true;
// Postgres reports an unknown column on read as 42703; PostgREST reports one in
// a write payload as PGRST204 ("Could not find the 'view_all_color' column").
const missingViewAll = (error: { code?: string; message?: string } | null) =>
  (error?.code === '42703' || error?.code === 'PGRST204') && /view_all_color/.test(error.message ?? '');

function clean(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseLayout(key: string, value: unknown): HomeProductLayout | null {
  if (value === null) return null;
  if (!isHomeProductLayout(value) || !defaultHomeProductLayout(key)) {
    throw new Error('Choose a supported product layout for this section.');
  }
  return value;
}

function parseSectionBanner(value: unknown): string | null {
  if (value === null || (typeof value === 'string' && !value.trim())) return null;
  if (typeof value !== 'string' || value.length > 2048) {
    throw new Error('Enter a valid HTTPS URL for the section banner.');
  }

  const url = URL.parse(value.trim());
  if (!url || url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Enter a valid HTTPS URL for the section banner.');
  }
  return url.href;
}

function parseBand(key: string, r: Record<string, unknown>) {
  const band = Boolean(r.band);
  if (band && !supportsBand(key)) throw new Error('Only product sections can use a designed band.');
  const theme = clean(r.band_theme);
  if (theme && !Object.hasOwn(BAND_THEMES, theme)) throw new Error('Choose a supported band theme.');
  const text = clean(r.text_color);
  if (text && !/^#[0-9a-f]{6}$/i.test(text)) throw new Error('Band text colour must be a six-digit hex such as #7A2E10.');
  const viewAll = clean(r.view_all_color);
  if (viewAll && !/^#[0-9a-f]{6}$/i.test(viewAll)) throw new Error('View All colour must be a six-digit hex such as #FFFFFF.');
  return { band, band_theme: band ? theme : null, text_color: band ? text : null,
    ...(r.view_all_color === undefined ? {} : { view_all_color: band ? viewAll : null }) };
}

async function listSections() {
  const [{ data, error }, { data: pins, error: pinsError }, colours] = await Promise.all([
    supabaseAdmin.from('home_sections').select(SELECT).order('sort_index', { ascending: true }),
    supabaseAdmin.from('home_section_products').select('section_key, product_id, position').order('position', { ascending: true }),
    viewAllColumn
      ? supabaseAdmin.from('home_sections').select('key, view_all_color')
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (error || pinsError) throw error ?? pinsError;
  if (missingViewAll(colours.error)) viewAllColumn = false;
  else if (colours.error) throw colours.error;
  const viewAllByKey = new Map(((colours.data ?? []) as { key: string; view_all_color: string | null }[]).map((row) => [row.key, row.view_all_color]));
  const byKey = new Map<string, string[]>();
  for (const pin of pins ?? []) byKey.set(pin.section_key, [...(byKey.get(pin.section_key) ?? []), pin.product_id]);
  const rows = (data ?? []).map((row) => ({ ...row, view_all_color: viewAllByKey.get(row.key) ?? null, product_ids: byKey.get(row.key) ?? [] }));
  return withRecommendedSection(withNewForYouSection(rows, () => ({
    key: 'new-for-you', title: 'New for you', subtitle: 'Fresh finds, just added.',
    enabled: true, sort_index: 0, bg_color: null, is_custom: false,
    pinned_only: false, use_premium_images: false, starts_at: null, ends_at: null,
    display_layout: 'horizontal', banner_image_url: null, source_category_id: null, product_ids: [],
    band: false, band_theme: null, text_color: null, view_all_color: null,
  })), () => ({
    key: RECOMMENDED_SECTION_KEY, title: RECOMMENDED_SECTION_TITLE, subtitle: null,
    enabled: true, sort_index: 0, bg_color: null, is_custom: true,
    pinned_only: true, use_premium_images: false, starts_at: null, ends_at: null,
    display_layout: 'horizontal', banner_image_url: null, source_category_id: null, product_ids: [],
    band: false, band_theme: null, text_color: null, view_all_color: null,
  })).map((row, index) => ({ ...row, sort_index: index * 10 }));
}

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    return NextResponse.json(await listSections());
  } catch {
    return NextResponse.json({ error: 'Could not load the home sections.' }, { status: 500 });
  }
}

// What's on Home: one Live switch. Changes only `enabled`; a fixed block that
// has no row yet gets one. Any other unknown key is refused.
export async function PATCH(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const key = typeof body?.key === 'string' ? body.key : '';
  const enabled = body?.enabled;
  if (!/^[a-z0-9-]{1,80}$/.test(key) || typeof enabled !== 'boolean') {
    return NextResponse.json({ error: 'Choose a section and whether to show it.' }, { status: 400 });
  }
  try {
    const { data, error } = await supabaseAdmin.from('home_sections').update({ enabled }).eq('key', key).select('key');
    if (error) throw error;
    if (!data?.length) {
      if (!FIXED_HOME_BLOCKS.includes(key) && key !== 'new-for-you') return NextResponse.json({ error: 'That section does not exist.' }, { status: 404 });
      const recommended = key === RECOMMENDED_SECTION_KEY;
      const inserted = await supabaseAdmin.from('home_sections').insert({
        key, enabled, sort_index: 0, is_custom: isCustomSection(key), pinned_only: recommended,
        ...(recommended ? { title: 'Recommended for you' } : {}),
      });
      if (inserted.error) throw inserted.error;
    }
    return NextResponse.json({ key, enabled });
  } catch {
    return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const list: unknown[] = Array.isArray(body?.sections) ? body.sections : [];

  try {
    // Reindex from the incoming order (0,10,20…) so a drag-reorder in the UI
    // becomes the new sort_index regardless of what the client sent.
    const rows: HomeSectionRow[] = list
      .filter(
        (r): r is Record<string, unknown> =>
          typeof r === 'object' && r !== null && typeof (r as Record<string, unknown>).key === 'string',
      )
      .map((r, i) => {
        const key = String(r.key);
        const title = clean(r.title);
        if (isCustomSection(key) && !title) throw new Error('Give every new section a title.');
        let sourceCategoryId: string | null | undefined;
        if (r.source_category_id !== undefined && acceptsPins(key)) {
          sourceCategoryId = parseSourceCategoryId(r.source_category_id);
        } else if (r.source_category_id != null) {
          throw new Error('Only product sections can use a category.');
        }
        return {
          key,
          title,
          subtitle: clean(r.subtitle),
          enabled: Boolean(r.enabled),
          sort_index: i * 10,
          bg_color: clean(r.bg_color),
          // A band's header image also lives in banner_image_url.
          ...((supportsHomeBanner(key) || (r.band === true && supportsBand(key))) && r.banner_image_url !== undefined
            ? { banner_image_url: parseSectionBanner(r.banner_image_url) } : {}),
          ...(r.display_layout === undefined ? {} : { display_layout: parseLayout(key, r.display_layout) }),
          // Sent so the upsert's insert half satisfies home_sections_custom_key_check.
          is_custom: isCustomSection(key),
          pinned_only: key === RECOMMENDED_SECTION_KEY || Boolean(r.pinned_only),
          use_premium_images: Boolean(r.use_premium_images),
          ...(key === RECOMMENDED_SECTION_KEY ? { source_category_id: null } : sourceCategoryId === undefined ? {} : { source_category_id: sourceCategoryId }),
          starts_at: scheduleToIso(r.starts_at),
          ends_at: scheduleToIso(r.ends_at),
          ...parseBand(key, r),
        };
      });

    if (rows.length === 0) return NextResponse.json({ error: 'No sections to save.' }, { status: 400 });
    for (const row of rows) {
      if (row.starts_at && row.ends_at && row.ends_at <= row.starts_at) throw new Error('A section must end after it starts.');
    }

    if (rows.some((row) => row.banner_image_url !== undefined)) {
      const omittedBanners = rows.filter((row) => row.banner_image_url === undefined);
      if (omittedBanners.length) {
        const { data, error } = await supabaseAdmin.from('home_sections')
          .select('key, banner_image_url').in('key', omittedBanners.map((row) => row.key));
        if (error) throw error;
        const saved = new Map((data ?? []).map((row) => [row.key, row.banner_image_url]));
        for (const row of omittedBanners) row.banner_image_url = saved.get(row.key) ?? null;
      }
    }

    // Older editor sessions omit the field. Preserve their saved layouts,
    // including when a payload mixes older and newer rows.
    const omitted = rows.filter((row) => row.display_layout === undefined);
    if (omitted.length > 0 && omitted.length < rows.length) {
      const { data, error } = await supabaseAdmin.from('home_sections')
        .select('key, display_layout').in('key', omitted.map((row) => row.key));
      if (error) throw error;
      const savedLayouts = new Map((data ?? []).map((row) => [row.key, row.display_layout]));
      for (const row of omitted) row.display_layout = savedLayouts.get(row.key) ?? null;
    }

    if (rows.some((row) => row.source_category_id !== undefined)) {
      const ids = [...new Set(rows.flatMap((row) => row.source_category_id ? [row.source_category_id] : []))];
      if (ids.length) {
        const { data, error } = await supabaseAdmin.from('categories').select('id').in('id', ids);
        if (error) throw error;
        if (data?.length !== ids.length) throw new Error('One of the selected categories no longer exists. Choose another category.');
      }
      const omittedSources = rows.filter((row) => row.source_category_id === undefined);
      if (omittedSources.length) {
        const { data, error } = await supabaseAdmin.from('home_sections')
          .select('key, source_category_id').in('key', omittedSources.map((row) => row.key));
        if (error) throw error;
        const savedSources = new Map((data ?? []).map((row) => [row.key, row.source_category_id]));
        for (const row of omittedSources) row.source_category_id = savedSources.get(row.key) ?? null;
      }
    }

    const viewAllPending = 'The View All colour needs the latest database update. Ask for it to be applied, then save again.';
    if (!viewAllColumn && rows.some((row) => row.view_all_color)) throw new Error(viewAllPending);
    const withoutViewAll = () => rows.map((row) => { const copy = { ...row }; delete copy.view_all_color; return copy; });
    let { error } = await supabaseAdmin.from('home_sections').upsert(viewAllColumn ? rows : withoutViewAll(), { onConflict: 'key' });
    if (missingViewAll(error)) {
      viewAllColumn = false;
      if (rows.some((row) => row.view_all_color)) throw new Error(viewAllPending);
      ({ error } = await supabaseAdmin.from('home_sections').upsert(withoutViewAll(), { onConflict: 'key' }));
    }
    if (error) throw error;

    return NextResponse.json(await listSections());
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not save the home sections.' }, { status: 400 });
  }
}

// New sections are shown by default. The customer app renders the section
// once it has an eligible saved product. Admin can still switch it off.
export async function POST(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const title = clean(body?.title);
  if (!title || title.length > 60) return NextResponse.json({ error: 'Give the section a title (up to 60 characters).' }, { status: 400 });
  const layout = body?.display_layout === undefined ? 'grid' : body.display_layout;
  if (!isHomeProductLayout(layout)) return NextResponse.json({ error: 'Choose a product layout.' }, { status: 400 });
  try {
    const { data: last, error: lastError } = await supabaseAdmin.from('home_sections').select('sort_index')
      .order('sort_index', { ascending: false }).limit(1).maybeSingle();
    if (lastError) throw lastError;
    const { error } = await supabaseAdmin.from('home_sections').insert({
      key: newCustomSectionKey(), title, enabled: true, is_custom: true, display_layout: layout, sort_index: (last?.sort_index ?? 0) + 10,
    });
    if (error) throw error;
    return NextResponse.json(await listSections(), { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Could not add the section.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const key = new URL(request.url).searchParams.get('key') ?? '';
  if (!isCustomSection(key) || key === RECOMMENDED_SECTION_KEY) return NextResponse.json({ error: 'Only sections you created can be deleted. Use Show on Home to hide the recommendations.' }, { status: 400 });
  try {
    const { error } = await supabaseAdmin.from('home_sections').delete().eq('key', key).eq('is_custom', true);
    if (error) throw error;
    return NextResponse.json(await listSections());
  } catch {
    return NextResponse.json({ error: 'Could not delete the section.' }, { status: 500 });
  }
}
