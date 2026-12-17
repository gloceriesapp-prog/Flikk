export const BENTO_ADVANCE_MS = 6000;
export const BENTO_PANEL_GAP = 17;
// Each card's colours: `header` is the pale tint the Home header takes while
// that card is centred, `background` the card, `band` its See all strip and
// `ink` its title.
export const BENTO_PALETTES = [
  { header: '#DDF0E5', background: '#CDE6D7', band: '#B4D8C2', ink: '#0E4A2C' }, // mint
  { header: '#DCEAF9', background: '#CBE0F7', band: '#AECDEF', ink: '#123E7A' }, // sky
  { header: '#FBE4EA', background: '#F7D3DD', band: '#EEB7C7', ink: '#8A1C45' }, // rose
  { header: '#E9E4FA', background: '#DCD4F5', band: '#C5B9EE', ink: '#46318F' }, // lavender
  { header: '#FCF0CF', background: '#F8E3AE', band: '#EED089', ink: '#6E4510' }, // butter
] as const;
export const bentoPalette = (index: number) => BENTO_PALETTES[((index % BENTO_PALETTES.length) + BENTO_PALETTES.length) % BENTO_PALETTES.length]!;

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
