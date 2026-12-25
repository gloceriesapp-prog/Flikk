import {
  DEFAULT_DEAL_ZONE_COINS,
  DEFAULT_DEAL_ZONE_HERO,
  DEFAULT_DEAL_ZONE_SECTIONS,
  type DealZoneSectionConfig,
} from '../../../../../packages/home-content/dealZone.js';
import type { Product } from '../home/products/types';
import type { DealZoneData, DealZoneItem, DealZoneSection } from './useDealZone';

function discountPercent(product: Product): number {
  const original = product.originalPrice ?? 0;
  if (!Number.isFinite(original) || original <= product.price || product.price < 0) return 0;
  return Math.round(((original - product.price) / original) * 100);
}

function resolveFallbackItems(
  section: DealZoneSectionConfig,
  pool: readonly Product[],
  limit: number,
): DealZoneItem[] {
  const available = pool.filter((p) => p.isAvailable !== false);
  let matched: Product[] = [];

  if (section.ruleType === 'max_price' && section.ruleValue !== null) {
    const cap = section.ruleValue;
    matched = available
      .filter((p) => p.price <= cap)
      .sort((a, b) => discountPercent(b) - discountPercent(a) || a.price - b.price);
  } else if (section.ruleType === 'min_discount') {
    const minPct = section.ruleValue ?? 1;
    matched = available
      .filter((p) => discountPercent(p) >= minPct)
      .sort((a, b) => discountPercent(b) - discountPercent(a));
  }

  // Keep rails and tabs populated with live discounted items on smaller catalogues.
  const finalList = (matched.length > 0 ? matched : available).slice(0, limit);
  return finalList.map((product) => ({
    product,
    priceHighlight: section.highlightPrice,
    promoTag: section.badgeLabel,
  }));
}

/**
 * Builds the Deal Zone payload from live /browse/deals products whenever the
 * dedicated /deal-zone backend route is not yet deployed (404). Never invents
 * fake products or prices.
 */
export function buildFallbackDealZone(products: readonly Product[], needsLocation: boolean): DealZoneData {
  const sortedPool = [...products].sort((a, b) => discountPercent(b) - discountPercent(a));
  const rails: DealZoneSection[] = [];
  const gridTabs: DealZoneSection[] = [];

  for (const section of [...DEFAULT_DEAL_ZONE_SECTIONS].sort((a, b) => a.sortIndex - b.sortIndex)) {
    const limit = section.kind === 'rail' ? 12 : 30;
    const entry: DealZoneSection = {
      id: section.id,
      slug: section.slug,
      title: section.title,
      subtitle: section.subtitle,
      kind: section.kind,
      ruleType: section.ruleType,
      ruleValue: section.ruleValue,
      highlightPrice: section.highlightPrice,
      badgeLabel: section.badgeLabel,
      sortIndex: section.sortIndex,
      items: resolveFallbackItems(section, sortedPool, limit),
    };
    if (section.kind === 'rail') {
      if (entry.items.length > 0 || sortedPool.length === 0) rails.push(entry);
    } else {
      gridTabs.push(entry);
    }
  }

  return {
    hero: { ...DEFAULT_DEAL_ZONE_HERO },
    needsLocation,
    usingDefaults: true,
    rails,
    gridTabs,
    coins: DEFAULT_DEAL_ZONE_COINS.filter((c) => c.enabled),
  };
}
