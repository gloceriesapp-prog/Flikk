import { NextResponse } from 'next/server';
import {
  DEFAULT_DEAL_ZONE_COINS,
  DEFAULT_DEAL_ZONE_HERO,
  DEFAULT_DEAL_ZONE_SECTIONS,
  cleanDealSlug,
  isDealZoneRuleType,
  isDealZoneSectionKind,
  normalizeDealZoneHero,
} from '../../../../../../packages/home-content/dealZone.js';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { UUID_PATTERN, cleanText, dealZoneFailed, isDealZonePending, parseSchedule } from './shared';

const HERO_COPY_KEY = 'dealZone.hero';

interface ProductPreviewRow {
  id: string;
  name: string;
  price: number;
  original_price: number | null;
  image_url: string | null;
  store_id: string | null;
}

interface PinRow {
  section_id: string;
  product_id: string;
  sort_index: number;
  price_highlight: boolean;
  promo_tag: string | null;
}

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  const [contentRes, sectionsRes, pinsRes, coinsRes] = await Promise.all([
    supabaseAdmin.from('app_content').select('copy').eq('id', true).maybeSingle(),
    supabaseAdmin
      .from('deal_zone_sections')
      .select('id, slug, title, subtitle, kind, rule_type, rule_value, highlight_price, badge_label, enabled, sort_index, starts_at, ends_at')
      .order('sort_index', { ascending: true }),
    supabaseAdmin
      .from('deal_zone_section_products')
      .select('section_id, product_id, sort_index, price_highlight, promo_tag')
      .order('sort_index', { ascending: true }),
    supabaseAdmin
      .from('deal_zone_coins')
      .select('id, label, badge_text, icon_key, target_slug, enabled, sort_index')
      .order('sort_index', { ascending: true }),
  ]);

  const copy = !contentRes.error && contentRes.data?.copy && typeof contentRes.data.copy === 'object'
    ? (contentRes.data.copy as Record<string, unknown>)
    : null;
  const hero = copy && HERO_COPY_KEY in copy ? normalizeDealZoneHero(copy[HERO_COPY_KEY]) : { ...DEFAULT_DEAL_ZONE_HERO };

  if (isDealZonePending(sectionsRes.error) || isDealZonePending(pinsRes.error) || isDealZonePending(coinsRes.error)) {
    return NextResponse.json({
      pending: true,
      hero,
      sections: DEFAULT_DEAL_ZONE_SECTIONS.map((s) => ({ ...s, items: [] })),
      coins: DEFAULT_DEAL_ZONE_COINS,
    });
  }
  if (sectionsRes.error) return dealZoneFailed('load Deal Zone sections', sectionsRes.error);
  if (pinsRes.error) return dealZoneFailed('load Deal Zone products', pinsRes.error);
  if (coinsRes.error) return dealZoneFailed('load Deal Zone coins', coinsRes.error);

  const pinRows = (pinsRes.data ?? []) as PinRow[];
  const productIds = [...new Set(pinRows.map((p) => p.product_id))];
  const productsById = new Map<string, ProductPreviewRow>();

  if (productIds.length > 0) {
    const productsRes = await supabaseAdmin
      .from('products')
      .select('id, name, price, original_price, image_url, store_id')
      .in('id', productIds);
    if (productsRes.error) return dealZoneFailed('load product previews', productsRes.error);
    for (const row of (productsRes.data ?? []) as ProductPreviewRow[]) {
      productsById.set(row.id, row);
    }
  }

  const pinsBySection = new Map<string, Array<{
    productId: string;
    name: string;
    price: number;
    originalPrice: number | null;
    imageUrl: string | null;
    priceHighlight: boolean;
    promoTag: string | null;
  }>>();

  for (const pin of pinRows) {
    const product = productsById.get(pin.product_id);
    if (!product) continue;
    const list = pinsBySection.get(pin.section_id) ?? [];
    list.push({
      productId: pin.product_id,
      name: product.name,
      price: Number(product.price),
      originalPrice: product.original_price === null ? null : Number(product.original_price),
      imageUrl: product.image_url,
      priceHighlight: pin.price_highlight === true,
      promoTag: pin.promo_tag ?? null,
    });
    pinsBySection.set(pin.section_id, list);
  }

  const sections = (sectionsRes.data ?? []).map((row) => ({
    id: row.id as string,
    slug: row.slug as string,
    title: row.title as string,
    subtitle: (row.subtitle as string | null) ?? null,
    kind: row.kind as 'rail' | 'grid_tab',
    ruleType: row.rule_type as 'manual' | 'max_price' | 'min_discount',
    ruleValue: row.rule_value === null ? null : Number(row.rule_value),
    highlightPrice: row.highlight_price === true,
    badgeLabel: (row.badge_label as string | null) ?? null,
    enabled: row.enabled === true,
    sortIndex: Number(row.sort_index),
    startsAt: (row.starts_at as string | null) ?? null,
    endsAt: (row.ends_at as string | null) ?? null,
    items: pinsBySection.get(row.id as string) ?? [],
  }));

  const coins = (coinsRes.data ?? []).map((row) => ({
    id: row.id as string,
    label: row.label as string,
    badgeText: row.badge_text as string,
    iconKey: row.icon_key as 'price' | 'clock' | 'combo' | 'percent',
    targetSlug: (row.target_slug as string | null) ?? null,
    enabled: row.enabled === true,
    sortIndex: Number(row.sort_index),
  }));

  return NextResponse.json({ pending: false, hero, sections, coins });
}

export async function POST(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const title = cleanText(body?.title, 80);
  const slug = cleanDealSlug(body?.slug || title);
  if (!title || !slug) {
    return NextResponse.json({ error: 'Enter a valid section title.' }, { status: 400 });
  }
  const kind = isDealZoneSectionKind(body?.kind) ? body.kind : 'rail';
  const ruleType = isDealZoneRuleType(body?.ruleType) ? body.ruleType : 'manual';
  const ruleValue = ruleType === 'manual' ? null : Number(body?.ruleValue ?? (ruleType === 'max_price' ? 99 : 10));
  if (ruleValue !== null && (!Number.isFinite(ruleValue) || ruleValue < 0)) {
    return NextResponse.json({ error: 'Rule threshold must be a non-negative number.' }, { status: 400 });
  }
  const startsAt = parseSchedule(body?.startsAt);
  const endsAt = parseSchedule(body?.endsAt);
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    return NextResponse.json({ error: 'End time must be after start time.' }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('deal_zone_sections')
    .insert({
      slug,
      title,
      subtitle: cleanText(body?.subtitle, 120),
      kind,
      rule_type: ruleType,
      rule_value: ruleValue,
      highlight_price: Boolean(body?.highlightPrice),
      badge_label: cleanText(body?.badgeLabel, 40),
      enabled: body?.enabled !== false,
      sort_index: Number.isFinite(Number(body?.sortIndex)) ? Math.round(Number(body?.sortIndex)) : 99,
      starts_at: startsAt,
      ends_at: endsAt,
    })
    .select('id, slug, title, subtitle, kind, rule_type, rule_value, highlight_price, badge_label, enabled, sort_index, starts_at, ends_at')
    .single();

  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'A section with that slug already exists.' }, { status: 409 });
    return dealZoneFailed('create section', error);
  }
  return NextResponse.json({ section: data }, { status: 201 });
}

export async function PUT(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const list = Array.isArray(body?.sections) ? (body.sections as Record<string, unknown>[]) : body ? [body] : [];
  if (!list.length) return NextResponse.json({ error: 'No section changes provided.' }, { status: 400 });

  for (let i = 0; i < list.length; i += 1) {
    const row = list[i];
    const id = typeof row?.id === 'string' ? row.id : '';
    if (!UUID_PATTERN.test(id)) return NextResponse.json({ error: 'Invalid section id.' }, { status: 400 });
    const title = cleanText(row.title, 80);
    if (!title) return NextResponse.json({ error: 'Every section needs a title.' }, { status: 400 });
    const kind = isDealZoneSectionKind(row.kind) ? row.kind : 'rail';
    const ruleType = isDealZoneRuleType(row.ruleType) ? row.ruleType : 'manual';
    const ruleValue = ruleType === 'manual' ? null : Number(row.ruleValue ?? 0);
    if (ruleValue !== null && (!Number.isFinite(ruleValue) || ruleValue < 0)) {
      return NextResponse.json({ error: 'Rule threshold must be a non-negative number.' }, { status: 400 });
    }
    const startsAt = parseSchedule(row.startsAt);
    const endsAt = parseSchedule(row.endsAt);
    if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
      return NextResponse.json({ error: 'End time must be after start time.' }, { status: 400 });
    }

    const { error } = await supabaseAdmin
      .from('deal_zone_sections')
      .update({
        title,
        subtitle: cleanText(row.subtitle, 120),
        kind,
        rule_type: ruleType,
        rule_value: ruleValue,
        highlight_price: Boolean(row.highlightPrice),
        badge_label: cleanText(row.badgeLabel, 40),
        enabled: row.enabled !== false,
        sort_index: Number.isFinite(Number(row.sortIndex)) ? Math.round(Number(row.sortIndex)) : i,
        starts_at: startsAt,
        ends_at: endsAt,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) return dealZoneFailed('update section', error);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  const url = new URL(request.url);
  const id = url.searchParams.get('id') ?? '';
  if (!UUID_PATTERN.test(id)) return NextResponse.json({ error: 'Invalid section id.' }, { status: 400 });

  const { error } = await supabaseAdmin.from('deal_zone_sections').delete().eq('id', id);
  if (error) return dealZoneFailed('delete section', error);
  return NextResponse.json({ ok: true });
}
