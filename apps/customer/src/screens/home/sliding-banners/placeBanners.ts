import type { SlidingRow } from '../../../../../../packages/home-content/slidingBanners.js';
import { placeRows } from '../../../../../../packages/home-content/homeBlocks.js';

export function rowsForScreen(rows: SlidingRow[], screen: string): SlidingRow[] {
  return rows.filter((row) => row.enabled && row.screen === screen && row.cards.length);
}

// Shared with Admin -> What's on Home, so both put rows in the same place.
export { placeRows as placeBanners };
