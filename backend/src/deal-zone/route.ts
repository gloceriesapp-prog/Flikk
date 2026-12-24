import { Router } from 'express';
import {
  DEFAULT_DEAL_ZONE_HERO,
  normalizeDealZoneHero,
  type DealZoneCoinConfig,
  type DealZoneSectionConfig,
} from '../../../packages/home-content/dealZone.js';
import { supabase } from '../db/supabase.js';
import { applyCustomerPrices } from '../lib/customerPrice.js';
import { AppError } from '../lib/errors.js';
import { PRODUCT_WITH_VARIANTS_SELECT } from '../routes/stores.js';
import { deliveryStores, hydrateBrowseInChunks } from '../customer-experience/browse.js';
import {
  buildDealZonePayload,
  defaultDealZoneConfig,
  resolveSectionItems,
  type DealProductMeta,
  type DealSectionPin,
} from './resolver.js';

export const dealZoneRouter = Router();
const HERO_COPY_KEY = 'dealZone.hero';
const MISSING_TABLE_CODES = new Set(['42P01', '42703', 'PGRST204', 'PGRST205']);

interface SectionRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  kind: 'rail' | 'grid_tab';
  rule_type: 'manual' | 'max_price' | 'min_discount';
  rule_value: number | null;
  highlight_price: boolean;
  badge_label: string | null;
  enabled: boolean;
  sort_index: number;
  starts_at: string | null;
  ends_at: string | null;
}

interface PinRow {
  section_id: string;
  product_id: string;
  sort_index: number;
  price_highlight: boolean;
  promo_tag: string | null;
}

interface CoinRow {
  id: string;
  label: string;
  badge_text: string;
  icon_key: 'price' | 'clock' | 'combo' | 'percent';
  target_slug: string | null;
  enabled: boolean;
  sort_index: number;
}

function isMissingTable(error: { code?: string } | null): boolean {
  return !!error && MISSING_TABLE_CODES.has(error.code ?? '');
}

async function loadConfig() {
  const [contentRes, sectionsRes, pinsRes, coinsRes] = await Promise.all([
    supabase.from('app_content').select('copy').eq('id', true).maybeSingle(),
    supabase.from('deal_zone_sections').select('id, slug, title, subtitle, kind, rule_type, rule_value, highlight_price, badge_label, enabled, sort_index, starts_at, ends_at').order('sort_index', { ascending: true }),
    supabase.from('deal_zone_section_products').select('section_id, product_id, sort_index, price_highlight, promo_tag').order('sort_index', { ascending: true }),
    supabase.from('deal_zone_coins').select('id, label, badge_text, icon_key, target_slug, enabled, sort_index').order('sort_index', { ascending: true }),
  ]);

  const copy = !contentRes.error && contentRes.data?.copy && typeof contentRes.data.copy === 'object'
    ? (contentRes.data.copy as Record<string, unknown>)
    : null;
  const hero = copy && HERO_COPY_KEY in copy ? normalizeDealZoneHero(copy[HERO_COPY_KEY]) : { ...DEFAULT_DEAL_ZONE_HERO };

  if (isMissingTable(sectionsRes.error) || isMissingTable(pinsRes.error) || isMissingTable(coinsRes.error)) {
    return { hero, ...defaultDealZoneConfig(), pinsBySection: new Map<string, DealSectionPin[]>(), usingDefaults: true };
  }
  if (sectionsRes.error) throw sectionsRes.error;
  if (pinsRes.error) throw pinsRes.error;
  if (coinsRes.error) throw coinsRes.error;

  const pinRows = (pinsRes.data ?? []) as PinRow[];
  const pinsBySection = new Map<string, DealSectionPin[]>();
  for (const row of pinRows) {
    const list = pinsBySection.get(row.section_id) ?? [];
    list.push({
      productId: row.product_id,
      sortIndex: row.sort_index,
      priceHighlight: row.price_highlight === true,
      promoTag: row.promo_tag ?? null,
    });
    pinsBySection.set(row.section_id, list);
  }

  const sections: DealZoneSectionConfig[] = ((sectionsRes.data ?? []) as SectionRow[]).map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle ?? null,
    kind: row.kind,
    ruleType: row.rule_type,
    ruleValue: row.rule_value === null ? null : Number(row.rule_value),
    highlightPrice: row.highlight_price === true,
    badgeLabel: row.badge_label ?? null,
    enabled: row.enabled === true,
    sortIndex: row.sort_index,
    startsAt: row.starts_at ?? null,
    endsAt: row.ends_at ?? null,
    productIds: (pinsBySection.get(row.id) ?? []).map((p) => p.productId),
  }));

  const coins: DealZoneCoinConfig[] = ((coinsRes.data ?? []) as CoinRow[]).map((row) => ({
    id: row.id,
    label: row.label,
    badgeText: row.badge_text,
    iconKey: row.icon_key,
    targetSlug: row.target_slug ?? null,
    enabled: row.enabled === true,
    sortIndex: row.sort_index,
  }));

  // If tables exist but are empty, serve shipped defaults so the page is never blank.
  if (!sections.length) {
    const defaults = defaultDealZoneConfig();
    return { hero, sections: defaults.sections, coins: coins.length ? coins : defaults.coins, pinsBySection, usingDefaults: true };
  }
  return { hero, sections, coins, pinsBySection, usingDefaults: false };
}

async function loadProductsForStores(
  stores: string[],
  pinnedIds: string[],
  poolLimit: number,
): Promise<{ byId: Map<string, DealProductMeta & Record<string, unknown>>; dealPool: (DealProductMeta & Record<string, unknown>)[] }> {
  const byId = new Map<string, DealProductMeta & Record<string, unknown>>();
  if (!stores.length) return { byId, dealPool: [] };

  const dealIdsRes = await supabase.rpc('deal_customer_product_ids', { p_stores: stores, p_limit: poolLimit });
  if (dealIdsRes.error) throw dealIdsRes.error;
  const dealIds = ((dealIdsRes.data ?? []) as { id: string }[]).map((row) => row.id);
  const allIds = [...new Set([...pinnedIds, ...dealIds])].map((id) => ({ id }));
  if (!allIds.length) return { byId, dealPool: [] };

  const hydrated = await hydrateBrowseInChunks(allIds, stores, PRODUCT_WITH_VARIANTS_SELECT);
  const priced = applyCustomerPrices(hydrated) as unknown as (DealProductMeta & Record<string, unknown>)[];
  for (const row of priced) byId.set(String(row.id), row);

  const dealPool = dealIds
    .map((id) => byId.get(id))
    .filter((row): row is DealProductMeta & Record<string, unknown> => row !== undefined);
  return { byId, dealPool };
}

dealZoneRouter.get('/', async (req, res, next) => {
  try {
    const hasCoords = req.query.lat !== undefined && req.query.lng !== undefined;
    const [config, stores] = await Promise.all([
      loadConfig(),
      hasCoords ? deliveryStores(req.query) : Promise.resolve([]),
    ]);

    const pinnedIds = [...config.pinsBySection.values()].flat().map((pin) => pin.productId);
    const { byId, dealPool } = await loadProductsForStores(stores, pinnedIds, 60);
    const payload = buildDealZonePayload({
      sections: config.sections,
      pinsBySection: config.pinsBySection,
      coins: config.coins,
      allProductsById: byId,
      dealPool,
    });

    res.json({
      hero: config.hero,
      needsLocation: !hasCoords,
      usingDefaults: config.usingDefaults,
      ...payload,
    });
  } catch (error) {
    next(error);
  }
});

dealZoneRouter.get('/sections/:slug', async (req, res, next) => {
  try {
    const slug = req.params.slug;
    if (typeof slug !== 'string' || !/^[a-z0-9][a-z0-9-]{0,47}$/.test(slug)) {
      throw new AppError(400, 'INVALID_SECTION', 'Invalid Deal Zone section.');
    }
    const [config, stores] = await Promise.all([loadConfig(), deliveryStores(req.query)]);
    const section = config.sections.find((s) => s.slug === slug);
    if (!section) throw new AppError(404, 'SECTION_NOT_FOUND', 'Deal Zone section not found.');

    const pins = config.pinsBySection.get(section.id) ?? [];
    const { byId, dealPool } = await loadProductsForStores(stores, pins.map((p) => p.productId), 80);
    const items = resolveSectionItems(section, pins, byId, dealPool, 60);

    res.json({
      section: {
        id: section.id,
        slug: section.slug,
        title: section.title,
        subtitle: section.subtitle,
        highlightPrice: section.highlightPrice,
        badgeLabel: section.badgeLabel,
      },
      items,
    });
  } catch (error) {
    next(error);
  }
});
