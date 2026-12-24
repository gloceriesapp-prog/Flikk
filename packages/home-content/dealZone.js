// Shared Deal Zone contracts, defaults, and validation used by backend,
// admin console, and customer app so rules and labels stay in sync.

export const DEAL_ZONE_SECTION_KINDS = ['rail', 'grid_tab'];
export const DEAL_ZONE_RULE_TYPES = ['manual', 'max_price', 'min_discount'];
export const DEAL_ZONE_COIN_ICONS = ['price', 'clock', 'combo', 'percent'];
export const DEAL_ZONE_CACHE_PATH = '/deal-zone';

export const DEFAULT_DEAL_ZONE_HERO = {
  eyebrow: 'Offer Zone',
  title: 'DEAL',
  accentTitle: 'zone',
  subtitle: 'Fresh deals from stores near you',
  backgroundColor: '#1E5B33',
  accentColor: '#FFE234',
  enabled: true,
};

export const DEFAULT_DEAL_ZONE_SECTIONS = [
  {
    id: 'under-99',
    slug: 'under-99',
    title: 'Under ₹99 deals',
    subtitle: 'Delivered fast!',
    kind: 'rail',
    ruleType: 'max_price',
    ruleValue: 99,
    highlightPrice: true,
    badgeLabel: null,
    enabled: true,
    sortIndex: 0,
    startsAt: null,
    endsAt: null,
    productIds: [],
  },
  {
    id: 'pantry-staples',
    slug: 'pantry-staples',
    title: 'Pantry staples',
    subtitle: 'Up to 70% off',
    kind: 'rail',
    ruleType: 'min_discount',
    ruleValue: 15,
    highlightPrice: false,
    badgeLabel: null,
    enabled: true,
    sortIndex: 1,
    startsAt: null,
    endsAt: null,
    productIds: [],
  },
  {
    id: 'this-hours-picks',
    slug: 'this-hours-picks',
    title: 'This hour’s picks',
    subtitle: 'Top discounts right now',
    kind: 'rail',
    ruleType: 'min_discount',
    ruleValue: 10,
    highlightPrice: false,
    badgeLabel: null,
    enabled: true,
    sortIndex: 2,
    startsAt: null,
    endsAt: null,
    productIds: [],
  },
  {
    id: 'for-you',
    slug: 'for-you',
    title: 'FOR YOU',
    subtitle: 'Best deals near you',
    kind: 'grid_tab',
    ruleType: 'min_discount',
    ruleValue: 1,
    highlightPrice: true,
    badgeLabel: null,
    enabled: true,
    sortIndex: 3,
    startsAt: null,
    endsAt: null,
    productIds: [],
  },
  {
    id: 'combo-deals',
    slug: 'combo-deals',
    title: 'COMBO DEALS',
    subtitle: 'Value packs & multi-saves',
    kind: 'grid_tab',
    ruleType: 'min_discount',
    ruleValue: 15,
    highlightPrice: false,
    badgeLabel: 'Combo Deals',
    enabled: true,
    sortIndex: 4,
    startsAt: null,
    endsAt: null,
    productIds: [],
  },
  {
    id: 'exclusive',
    slug: 'exclusive',
    title: 'EXCLUSIVE',
    subtitle: 'Gloceries specials',
    kind: 'grid_tab',
    ruleType: 'min_discount',
    ruleValue: 25,
    highlightPrice: true,
    badgeLabel: 'Exclusive Deal',
    enabled: true,
    sortIndex: 5,
    startsAt: null,
    endsAt: null,
    productIds: [],
  },
];

export const DEFAULT_DEAL_ZONE_COINS = [
  {
    id: 'coin-under-99',
    label: 'Under ₹99',
    badgeText: '₹99',
    iconKey: 'price',
    targetSlug: 'under-99',
    enabled: true,
    sortIndex: 0,
  },
  {
    id: 'coin-limited',
    label: 'Limited Time',
    badgeText: 'NOW',
    iconKey: 'clock',
    targetSlug: 'this-hours-picks',
    enabled: true,
    sortIndex: 1,
  },
  {
    id: 'coin-combo',
    label: 'Combo',
    badgeText: '2×',
    iconKey: 'combo',
    targetSlug: 'combo-deals',
    enabled: true,
    sortIndex: 2,
  },
  {
    id: 'coin-half-price',
    label: 'Big Savings',
    badgeText: '50%',
    iconKey: 'percent',
    targetSlug: 'exclusive',
    enabled: true,
    sortIndex: 3,
  },
];

export function isSectionScheduleLive(section, now = Date.now()) {
  if (!section || section.enabled === false) return false;
  if (section.startsAt) {
    const start = Date.parse(section.startsAt);
    if (Number.isFinite(start) && start > now) return false;
  }
  if (section.endsAt) {
    const end = Date.parse(section.endsAt);
    if (Number.isFinite(end) && end <= now) return false;
  }
  return true;
}

export function cleanHexColor(value, fallback) {
  if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value.trim())) {
    return value.trim().toUpperCase();
  }
  return fallback;
}

export function cleanDealSlug(value) {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

export function isDealZoneSectionKind(value) {
  return DEAL_ZONE_SECTION_KINDS.includes(value);
}

export function isDealZoneRuleType(value) {
  return DEAL_ZONE_RULE_TYPES.includes(value);
}

export function isDealZoneCoinIcon(value) {
  return DEAL_ZONE_COIN_ICONS.includes(value);
}

export function normalizeDealZoneHero(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...DEFAULT_DEAL_ZONE_HERO };
  return {
    eyebrow: typeof raw.eyebrow === 'string' && raw.eyebrow.trim() ? raw.eyebrow.trim().slice(0, 40) : DEFAULT_DEAL_ZONE_HERO.eyebrow,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 24) : DEFAULT_DEAL_ZONE_HERO.title,
    accentTitle: typeof raw.accentTitle === 'string' && raw.accentTitle.trim() ? raw.accentTitle.trim().slice(0, 24) : DEFAULT_DEAL_ZONE_HERO.accentTitle,
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle.trim().slice(0, 80) : DEFAULT_DEAL_ZONE_HERO.subtitle,
    backgroundColor: cleanHexColor(raw.backgroundColor, DEFAULT_DEAL_ZONE_HERO.backgroundColor),
    accentColor: cleanHexColor(raw.accentColor, DEFAULT_DEAL_ZONE_HERO.accentColor),
    enabled: raw.enabled !== false,
  };
}
