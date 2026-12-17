export const BENTO_ADVANCE_MS = 6000;
export const BENTO_PANEL_GAP = 17;
export const BENTO_PALETTES = [
  { background: '#B7EAE8', ink: '#007F80' },
  { background: '#FAD9E1', ink: '#A21D4B' },
  { background: '#E3DDF8', ink: '#59429B' },
  { background: '#E1EDCA', ink: '#38652A' },
  { background: '#FBE7B0', ink: '#885414' },
] as const;

export function bentoCarouselMetrics(width: number) {
  const panelWidth = Math.min(310, Math.round(width * 0.65));
  return { panelWidth, step: panelWidth + BENTO_PANEL_GAP, inset: (width - panelWidth) / 2 };
}

// A duplicate on each end lets the native scroller cross either boundary.
export function bentoLoopItems<T>(items: T[]): { item: T; index: number; duplicate: boolean }[] {
  const real = items.map((item, index) => ({ item, index, duplicate: false }));
  return items.length > 1 ? [
    { item: items[items.length - 1]!, index: items.length - 1, duplicate: true },
    ...real,
    { item: items[0]!, index: 0, duplicate: true },
  ] : real;
}
