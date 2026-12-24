import type {
  DealZoneCoinIcon,
  DealZoneHeroConfig,
  DealZoneRuleType,
  DealZoneSectionKind,
} from '../../../../../packages/home-content/dealZone.js';

export interface DealZoneProductItem {
  productId: string;
  name: string;
  price: number;
  originalPrice: number | null;
  imageUrl: string | null;
  priceHighlight: boolean;
  promoTag: string | null;
}

export interface DealZoneSectionDTO {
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
  items: DealZoneProductItem[];
}

export interface DealZoneCoinDTO {
  id: string;
  label: string;
  badgeText: string;
  iconKey: DealZoneCoinIcon;
  targetSlug: string | null;
  enabled: boolean;
  sortIndex: number;
}

export interface DealZoneAdminResponse {
  pending: boolean;
  hero: DealZoneHeroConfig;
  sections: DealZoneSectionDTO[];
  coins: DealZoneCoinDTO[];
}

export interface CatalogProductHit {
  id: string;
  name: string;
  price: number;
  originalPrice: number | null;
  imageUrl: string | null;
  storeId: string | null;
}
