import { useQuery } from '@tanstack/react-query';
import type {
  DealZoneCoinConfig,
  DealZoneHeroConfig,
  DealZoneRuleType,
  DealZoneSectionKind,
} from '../../../../../packages/home-content/dealZone.js';
import { ApiError, apiRequest } from '../../api/client';
import { mapApiProduct, type ApiProduct } from '../../api/products';
import { useLocationStore } from '../../store/useLocationStore';
import type { Product } from '../home/products/types';
import { buildFallbackDealZone } from './buildFallbackDealZone';

export interface DealZoneItem {
  product: Product;
  priceHighlight: boolean;
  promoTag: string | null;
}

export interface DealZoneSection {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  kind: DealZoneSectionKind;
  ruleType: DealZoneRuleType;
  ruleValue: number | null;
  highlightPrice: boolean;
  badgeLabel: string | null;
  sortIndex: number;
  items: DealZoneItem[];
}

export interface DealZoneData {
  hero: DealZoneHeroConfig;
  needsLocation: boolean;
  usingDefaults: boolean;
  rails: DealZoneSection[];
  gridTabs: DealZoneSection[];
  coins: DealZoneCoinConfig[];
}

interface RawDealItem {
  product: ApiProduct;
  priceHighlight: boolean;
  promoTag: string | null;
}

interface RawDealSection extends Omit<DealZoneSection, 'items'> {
  items: RawDealItem[];
}

interface RawDealZoneResponse extends Omit<DealZoneData, 'rails' | 'gridTabs'> {
  rails: RawDealSection[];
  gridTabs: RawDealSection[];
}

function mapSection(section: RawDealSection): DealZoneSection {
  return {
    ...section,
    items: section.items.map((item) => ({
      product: mapApiProduct(item.product),
      priceHighlight: item.priceHighlight === true,
      promoTag: item.promoTag ?? null,
    })),
  };
}

function isMissingEndpoint(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 501);
}

export async function loadDealZoneData(
  location: { latitude: number; longitude: number } | null,
  signal?: AbortSignal,
): Promise<DealZoneData> {
  const params = location
    ? `?lat=${encodeURIComponent(String(location.latitude))}&lng=${encodeURIComponent(String(location.longitude))}`
    : '';
  try {
    const raw = await apiRequest<RawDealZoneResponse>(`/deal-zone${params}`, { auth: false, signal });
    return {
      hero: raw.hero,
      needsLocation: raw.needsLocation === true,
      usingDefaults: raw.usingDefaults === true,
      rails: (raw.rails ?? []).map(mapSection),
      gridTabs: (raw.gridTabs ?? []).map(mapSection),
      coins: raw.coins ?? [],
    };
  } catch (error) {
    if (!isMissingEndpoint(error)) throw error;
    if (!location) return buildFallbackDealZone([], true);
    const liveDeals = await apiRequest<ApiProduct[]>('/browse/deals', { auth: false, signal });
    return buildFallbackDealZone(liveDeals.map(mapApiProduct), false);
  }
}

export function useDealZone() {
  const location = useLocationStore((s) => s.location);
  return useQuery<DealZoneData>({
    queryKey: ['deal-zone', location?.latitude ?? null, location?.longitude ?? null],
    queryFn: ({ signal }) => loadDealZoneData(location, signal),
    staleTime: 60_000,
    gcTime: 10 * 60_000,
  });
}
