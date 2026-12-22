export type DealZoneSectionKind = 'rail' | 'grid_tab';
export type DealZoneRuleType = 'manual' | 'max_price' | 'min_discount';
export type DealZoneCoinIcon = 'price' | 'clock' | 'combo' | 'percent';

export interface DealZoneHeroConfig {
  eyebrow: string;
  title: string;
  accentTitle: string;
  subtitle: string;
  backgroundColor: string;
  accentColor: string;
  enabled: boolean;
}

export interface DealZoneSectionConfig {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  kind: DealZoneSectionKind;
  ruleType: DealZoneRuleType;
  ruleValue: number | null;
  highlightPrice: boolean;
  badgeLabel: string | null;
  enabled: boolean;
  sortIndex: number;
  startsAt: string | null;
  endsAt: string | null;
  productIds: string[];
}

export interface DealZoneCoinConfig {
  id: string;
  label: string;
  badgeText: string;
  iconKey: DealZoneCoinIcon;
  targetSlug: string | null;
  enabled: boolean;
  sortIndex: number;
}

export const DEAL_ZONE_SECTION_KINDS: readonly DealZoneSectionKind[];
export const DEAL_ZONE_RULE_TYPES: readonly DealZoneRuleType[];
export const DEAL_ZONE_COIN_ICONS: readonly DealZoneCoinIcon[];
export const DEAL_ZONE_CACHE_PATH: string;

export const DEFAULT_DEAL_ZONE_HERO: DealZoneHeroConfig;
export const DEFAULT_DEAL_ZONE_SECTIONS: DealZoneSectionConfig[];
export const DEFAULT_DEAL_ZONE_COINS: DealZoneCoinConfig[];

export function isSectionScheduleLive(
  section: { enabled?: boolean; startsAt?: string | null; endsAt?: string | null },
  now?: number,
): boolean;
export function cleanHexColor(value: unknown, fallback: string): string;
export function cleanDealSlug(value: unknown): string;
export function isDealZoneSectionKind(value: unknown): value is DealZoneSectionKind;
export function isDealZoneRuleType(value: unknown): value is DealZoneRuleType;
export function isDealZoneCoinIcon(value: unknown): value is DealZoneCoinIcon;
export function normalizeDealZoneHero(raw: unknown): DealZoneHeroConfig;
