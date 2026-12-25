import { useMemo } from 'react';
import { readSlidingBanners } from '../../../../../../packages/home-content/slidingBanners.js';
import { useAppConfig } from '../../../api/appConfig';
import type { HomeBrowseItem } from '../browse/homeBrowseTypes';
import { placeBanners, rowsForScreen } from './placeBanners';
import { SlidingBannerRow } from './SlidingBannerRow';

export function useSlidingRows(screen: string) {
  const config = useAppConfig();
  const copy = config?.copy;
  return useMemo(() => rowsForScreen(readSlidingBanners(copy), screen), [copy, screen]);
}

const toItem = (row: Parameters<typeof SlidingBannerRow>[0]['row']): HomeBrowseItem => ({
  key: `sliding-banners-${row.id}`,
  getImageUrls: () => row.cards.map((card) => card.imageUrl || undefined),
  node: <SlidingBannerRow row={row} />,
});

/** A Home list with this screen's banner rows slotted in. */
export function useSlidingBannerItems(items: HomeBrowseItem[], screen: string): HomeBrowseItem[] {
  const rows = useSlidingRows(screen);
  return useMemo(() => (rows.length ? placeBanners(items, rows, toItem) : items), [items, rows]);
}
