import { useMemo } from 'react';
import { SLIDING_DEFAULT_SECONDS, type SlidingRow } from '../../../../../../packages/home-content/slidingBanners.js';
import { useCategoryCards } from '../category-cards/useCategoryCards';

const COLOURS = [['#0E3C02', '#082501'], ['#0A3D78', '#062650'], ['#8C3200', '#5C2000'], ['#6E0F2C', '#47081B']] as const;
const MAX = 6;

// Until admin saves a row of their own, the shop categories slide below Namma
// Brands: names and pictures only, never an offer or a claim.
export function useDefaultSlidingRow(): SlidingRow {
  const { items } = useCategoryCards();
  return useMemo(() => ({
    id: 'shop-categories', enabled: true, order: 0, screen: 'all', placement: 'namma-brands', seconds: SLIDING_DEFAULT_SECONDS,
    cards: items.slice(0, MAX).map((item, index) => ({
      title: item.name, subtitle: '', buttonLabel: 'Shop now', imageUrl: item.imageUrl, imageFit: 'corner' as const,
      bgFrom: COLOURS[index % COLOURS.length]![0], bgTo: COLOURS[index % COLOURS.length]![1],
      targetType: item.targetType, targetId: item.targetId, targetParentId: item.targetParentId ?? '',
    })),
  }), [items]);
}
