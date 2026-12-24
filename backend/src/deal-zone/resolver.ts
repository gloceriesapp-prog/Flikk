import {
  DEFAULT_DEAL_ZONE_COINS,
  DEFAULT_DEAL_ZONE_SECTIONS,
  isSectionScheduleLive,
  type DealZoneCoinConfig,
  type DealZoneSectionConfig,
} from '../../../packages/home-content/dealZone.js';

export interface DealProductMeta {
  id: string;
  price: number;
  original_price?: number | null;
  available_quantity?: number | null;
  is_available?: boolean | null;
}

export interface DealSectionPin {
  productId: string;
  sortIndex: number;
  priceHighlight: boolean;
  promoTag: string | null;
}

export interface ResolvedDealProduct<T extends DealProductMeta = DealProductMeta> {
  product: T;
  priceHighlight: boolean;
  promoTag: string | null;
}

export interface ResolvedDealSection<T extends DealProductMeta = DealProductMeta> {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  kind: DealZoneSectionConfig['kind'];
  ruleType: DealZoneSectionConfig['ruleType'];
  ruleValue: number | null;
  highlightPrice: boolean;
  badgeLabel: string | null;
  sortIndex: number;
  items: ResolvedDealProduct<T>[];
}

export function discountPercent(product: DealProductMeta): number {
  const original = Number(product.original_price ?? 0);
  const price = Number(product.price ?? 0);
  if (!Number.isFinite(original) || !Number.isFinite(price) || original <= price || price < 0) return 0;
  return Math.round(((original - price) / original) * 100);
}

function isInStock(product: DealProductMeta): boolean {
  if (product.is_available === false) return false;
  if (product.available_quantity !== undefined && product.available_quantity !== null && product.available_quantity <= 0) {
    return false;
  }
  return true;
}

export function resolveSectionItems<T extends DealProductMeta>(
  section: DealZoneSectionConfig,
  pins: readonly DealSectionPin[],
  allProductsById: ReadonlyMap<string, T>,
  dealPool: readonly T[],
  limit = 12,
): ResolvedDealProduct<T>[] {
  const seen = new Set<string>();
  const resolved: ResolvedDealProduct<T>[] = [];

  const pushProduct = (product: T | undefined, priceHighlight: boolean, promoTag: string | null) => {
    if (!product || seen.has(product.id) || !isInStock(product)) return;
    seen.add(product.id);
    resolved.push({ product, priceHighlight, promoTag });
  };

  // Manual pins always come first in admin-curated order.
  const orderedPins = [...pins].sort((a, b) => a.sortIndex - b.sortIndex);
  for (const pin of orderedPins) {
    pushProduct(
      allProductsById.get(pin.productId),
      pin.priceHighlight || section.highlightPrice,
      pin.promoTag ?? section.badgeLabel,
    );
    if (resolved.length >= limit) return resolved;
  }

  // Rule-based rows fill remaining slots (and power fallback before migration).
  if (section.ruleType === 'max_price' && section.ruleValue !== null) {
    const cap = section.ruleValue;
    const matches = dealPool
      .filter((p) => Number(p.price) <= cap)
      .sort((a, b) => discountPercent(b) - discountPercent(a) || Number(a.price) - Number(b.price));
    for (const product of matches) {
      pushProduct(product, section.highlightPrice, section.badgeLabel);
      if (resolved.length >= limit) break;
    }
  } else if (section.ruleType === 'min_discount') {
    const minPct = section.ruleValue ?? 1;
    const matches = dealPool
      .filter((p) => discountPercent(p) >= minPct)
      .sort((a, b) => discountPercent(b) - discountPercent(a));
    for (const product of matches) {
      pushProduct(product, section.highlightPrice, section.badgeLabel);
      if (resolved.length >= limit) break;
    }
  }

  return resolved;
}

export function buildDealZonePayload<T extends DealProductMeta>({
  sections,
  pinsBySection,
  coins,
  allProductsById,
  dealPool,
  now = Date.now(),
}: {
  sections: readonly DealZoneSectionConfig[];
  pinsBySection: ReadonlyMap<string, readonly DealSectionPin[]>;
  coins: readonly DealZoneCoinConfig[];
  allProductsById: ReadonlyMap<string, T>;
  dealPool: readonly T[];
  now?: number;
}): {
  rails: ResolvedDealSection<T>[];
  gridTabs: ResolvedDealSection<T>[];
  coins: DealZoneCoinConfig[];
} {
  const liveSections = [...sections]
    .filter((section) => isSectionScheduleLive(section, now))
    .sort((a, b) => a.sortIndex - b.sortIndex);

  const rails: ResolvedDealSection<T>[] = [];
  const gridTabs: ResolvedDealSection<T>[] = [];

  for (const section of liveSections) {
    const pins = pinsBySection.get(section.id) ?? [];
    const limit = section.kind === 'rail' ? 12 : 30;
    let items = resolveSectionItems(section, pins, allProductsById, dealPool, limit);
    // For automatic default rails with strict thresholds on small catalogues,
    // gracefully show remaining live discounted deals instead of empty gaps.
    if (items.length === 0 && pins.length === 0 && section.ruleType !== 'manual' && dealPool.length > 0) {
      items = dealPool
        .filter(isInStock)
        .slice(0, limit)
        .map((product) => ({
          product,
          priceHighlight: section.highlightPrice,
          promoTag: section.badgeLabel,
        }));
    }
    const entry: ResolvedDealSection<T> = {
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
      items,
    };
    if (section.kind === 'rail') {
      if (items.length > 0 || dealPool.length === 0) rails.push(entry);
    } else {
      gridTabs.push(entry);
    }
  }

  const activeCoins = [...coins]
    .filter((coin) => coin.enabled !== false)
    .sort((a, b) => a.sortIndex - b.sortIndex);

  return { rails, gridTabs, coins: activeCoins };
}

export function defaultDealZoneConfig() {
  return {
    sections: DEFAULT_DEAL_ZONE_SECTIONS.map((s) => ({ ...s, productIds: [...s.productIds] })),
    coins: DEFAULT_DEAL_ZONE_COINS.map((c) => ({ ...c })),
  };
}
