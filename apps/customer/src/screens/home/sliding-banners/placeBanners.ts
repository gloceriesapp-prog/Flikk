import type { SlidingRow } from '../../../../../../packages/home-content/slidingBanners.js';

// A tab's own header art stays first; "top" means just under it.
const LEADING = new Set(['quick-category-header-banner', 'udupi-welcome', 'festival-welcome']);

export function rowsForScreen(rows: SlidingRow[], screen: string): SlidingRow[] {
  return rows.filter((row) => row.enabled && row.screen === screen && row.cards.length);
}

/** Puts each row where admin asked. A block that is not on screen means top. */
export function placeBanners<T extends { key: string }>(items: T[], rows: SlidingRow[], toItem: (row: SlidingRow) => T): T[] {
  const out = [...items];
  let top = 0;
  while (top < out.length && LEADING.has(out[top]!.key)) top += 1;
  // Reverse, so rows sharing a spot keep admin's order.
  for (const row of [...rows].reverse()) {
    const footer = out.findIndex((item) => item.key === 'brand-footer');
    const after = out.findIndex((item) => item.key === row.placement);
    const at = row.placement === 'bottom' ? (footer >= 0 ? footer : out.length) : after >= 0 ? after + 1 : top;
    out.splice(at, 0, toItem(row));
  }
  return out;
}
