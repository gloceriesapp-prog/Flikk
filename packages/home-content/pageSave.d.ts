import type { PageLayout } from './pageLayout.js';
import type { SlidingRow } from './slidingBanners.js';
export declare function savePageToCopy(baseCopy: Record<string, unknown> | null | undefined, screen: string, layout: PageLayout, rows: SlidingRow[]): { copy: Record<string, string>; rows: SlidingRow[] };
