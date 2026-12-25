import { useMemo } from 'react';
import { readSlidingBanners } from '../../../../../../packages/home-content/slidingBanners.js';
import { useAppConfig } from '../../../api/appConfig';
import type { HomeBrowseItem } from '../browse/homeBrowseTypes';
import { placeBanners, rowsForScreen } from './placeBanners';
import { SlidingBannerRow } from './SlidingBannerRow';
import { useDefaultSlidingRow } from './useDefaultSlidingRow';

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
  const saved = useSlidingRows(screen);
  const config = useAppConfig();
  const fallback = useDefaultSlidingRow();
  // Any saved row, even a switched-off one, means admin is in charge.
  const untouched = useMemo(() => !readSlidingBanners(config?.copy).length, [config?.copy]);
  const rows = useMemo(() => (screen === 'all' && untouched && fallback.cards.length > 1 ? [fallback] : saved), [screen, untouched, fallback, saved]);
  return useMemo(() => (rows.length ? placeBanners(items, rows, toItem) : items), [items, rows]);
}
