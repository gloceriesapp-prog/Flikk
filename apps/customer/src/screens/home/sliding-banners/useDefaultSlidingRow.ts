import { useMemo } from 'react';
import { SHOP_ROW_ID, SHOP_ROW_PLACEMENT } from '../../../../../../packages/home-content/homeBlocks.js';
import { FRAME_FROM, FRAME_TO, SLIDING_DEFAULT_SECONDS, STORY_PLACEMENT, STORY_ROW_ID, type SlidingRow } from '../../../../../../packages/home-content/slidingBanners.js';
import { useCategoryCards } from '../category-cards/useCategoryCards';

const COLOURS = [['#0E3C02', '#082501'], ['#0A3D78', '#062650'], ['#8C3200', '#5C2000'], ['#6E0F2C', '#47081B']] as const;
const MAX = 6;

// Until admin saves a row of their own, the shop categories slide below Namma
// Brands: names and pictures only, never an offer or a claim.
export function useDefaultSlidingRow(): SlidingRow {
  const { items } = useCategoryCards();
  return useMemo(() => ({
    id: SHOP_ROW_ID, enabled: true, order: 0, screen: 'all', placement: SHOP_ROW_PLACEMENT, seconds: SLIDING_DEFAULT_SECONDS,
    cards: items.slice(0, MAX).map((item, index) => ({
      title: item.name, subtitle: '', buttonLabel: 'Shop now', imageUrl: item.imageUrl, imageFit: 'corner' as const,
      bgFrom: COLOURS[index % COLOURS.length]![0], bgTo: COLOURS[index % COLOURS.length]![1],
      targetType: item.targetType, targetId: item.targetId, targetParentId: item.targetParentId ?? '',
    })),
  }), [items]);
}

// Until admin saves framed cards, the shop categories show below the welcome
// banner: names and pictures only.
export function useDefaultStoryRow(): SlidingRow {
  const { items } = useCategoryCards();
  return useMemo(() => ({
    id: STORY_ROW_ID, enabled: true, order: 0, screen: 'all', placement: STORY_PLACEMENT, seconds: 0,
    layout: 'tall' as const, frame: true, frameFrom: FRAME_FROM, frameTo: FRAME_TO,
    cards: items.slice(0, 8).map((item, index) => ({
      title: item.name, subtitle: '', buttonLabel: '', imageUrl: item.imageUrl, bgImageUrl: '', imageFit: 'corner' as const,
      bgFrom: COLOURS[index % COLOURS.length]![0], bgTo: COLOURS[index % COLOURS.length]![1],
      targetType: item.targetType, targetId: item.targetId, targetParentId: item.targetParentId ?? '',
    })),
  }), [items]);
}
