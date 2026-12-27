import { useMemo } from 'react';
import { applyPageOrder, cardRowBlockId, readPageLayout } from '../../../../../../packages/home-content/pageLayout.js';
import { readSlidingBanners } from '../../../../../../packages/home-content/slidingBanners.js';
import { useAppConfig } from '../../../api/appConfig';
import type { HomeBrowseItem } from '../browse/homeBrowseTypes';
import { placeBanners, rowsForScreen } from './placeBanners';
import { SlidingBannerRow } from './SlidingBannerRow';
import { useDefaultSlidingRow, useDefaultStoryRow } from './useDefaultSlidingRow';

export function useSlidingRows(screen: string) {
  const config = useAppConfig();
  const copy = config?.copy;
  return useMemo(() => rowsForScreen(readSlidingBanners(copy), screen), [copy, screen]);
}

const toItem = (row: Parameters<typeof SlidingBannerRow>[0]['row']): HomeBrowseItem => ({
  key: cardRowBlockId(row.id),
  getImageUrls: () => row.cards.map((card) => card.imageUrl || undefined),
  node: <SlidingBannerRow row={row} />,
});

/** A Home list with this screen's card rows slotted in, in admin's block order. */
export function useSlidingBannerItems(items: HomeBrowseItem[], screen: string): HomeBrowseItem[] {
  const saved = useSlidingRows(screen);
  const config = useAppConfig();
  const fallback = useDefaultSlidingRow();
  const storyFallback = useDefaultStoryRow();
  // Any saved row, even a switched-off one, means admin is in charge. Tall
  // cards on a category tab say nothing about Home, so they don't count.
  // Framed cards are separate: saving them leaves the sliding row alone.
  const untouched = useMemo(() => !readSlidingBanners(config?.copy).some((row) => !row.frame && !row.look && (row.layout !== 'tall' || row.screen === 'all')), [config?.copy]);
  const noStory = useMemo(() => !readSlidingBanners(config?.copy).some((row) => row.frame && row.screen === 'all'), [config?.copy]);
  const rows = useMemo(() => {
    if (screen !== 'all') return saved;
    return [
      ...(noStory && storyFallback.cards.length > 1 ? [storyFallback] : []),
      ...saved,
      ...(untouched && fallback.cards.length > 1 ? [fallback] : []),
    ];
  }, [screen, noStory, storyFallback, untouched, fallback, saved]);
  const placed = useMemo(() => {
    if (!rows.length) return items;
    // Admin's own cards under the header replace the built-in Meat or Grocery cards.
    const own = rows.some((row) => row.layout === 'tall' && !row.look && row.placement === 'top');
    return placeBanners(own ? items.filter((item) => item.key !== 'meat-category-tiles' && item.key !== 'grocery-categories') : items, rows, toItem);
  }, [items, rows]);
  const layout = useMemo(() => readPageLayout(config?.copy, screen), [config?.copy, screen]);
  return useMemo(() => applyPageOrder(placed, layout), [placed, layout]);
}
