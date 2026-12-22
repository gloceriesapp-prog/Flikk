import { HOME_TAB_PALETTES } from '../header-theme/homeHeaderPalette';

// Five cards: four in a 2x2 on the left, the hero spanning both rows at the
// right end. Two cards: a row with the hero one row tall. Else the hero alone.
// Bento look: a full-width band that continues the Home header's colour
// (header -> strip, homeHeaderPalette), white cards floating on it.
export const BLOCK_BG = HOME_TAB_PALETTES.all.header;
export const BLOCK_BG_BOTTOM = HOME_TAB_PALETTES.all.bottom;
// Compact header artwork by a quarter, preserving its full composition.
export const HEADER_HEIGHT_SCALE = 0.75;
// Full width: the block runs edge to edge, cards inset by SIDE.
export const MARGIN = 0;
export const SIDE = 12;
export const GAP = 10;
export const RADIUS = 18;
// Soft lift for the white cards on the coloured block (no hard borders).
export const CARD_SHADOW = { shadowColor: '#0B3A55', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 } as const;
export const BORDER = '#E6ECF7';
export const TITLE_COLOR = '#101828';
export const LINE_COLOR = '#667085';
// Shared top-label size and green colour; dark colour also serves hero prices.
export const TAG_HEIGHT = 22;
export const HERO_TAG_HEIGHT = 30;
// Card palette: Coconut Cream cards with warm-ink titles; tags in the brand
// maroon (white text); discounts ("₹40 off", "Up to 30%") in Deepa Yellow.
export const CARD_BG = '#FFF6E8';
export const CARD_TITLE = '#1A0F11';
export const TAG_BG = '#8E1B2E';
export const TAG_TEXT = '#FFFFFF';
export const DISCOUNT_BG = '#FFC83D';
export const DISCOUNT_TEXT = '#111111';
export const HERO_TAG_BG = TAG_BG;
export const TAG_LEAD_BG = '#474A40';
export const TAG_LEAD_TEXT = '#FFFFFF';
export const TAG_VALUE_BG = DISCOUNT_BG;
export const TAG_VALUE_TEXT = DISCOUNT_TEXT;

export type GridShape = 'full' | 'row' | 'hero-only';
// Pure: how many cards to show and in which shape (never an odd gap).
export function gridShape(cardCount: number): { shape: GridShape; cards: number } {
  if (cardCount >= 4) return { shape: 'full', cards: 4 };
  if (cardCount >= 2) return { shape: 'row', cards: 2 };
  return { shape: 'hero-only', cards: 0 };
}

export function gridMetrics(screenWidth: number) {
  const column = Math.floor((screenWidth - MARGIN * 2 - SIDE * 2 - GAP * 2) / 3);
  // Slightly taller than wide: tag and title on top, photos fill the rest.
  const cardHeight = Math.round(column * 1.08);
  // 2x1: one taller row, so the hero's title, price and photo still fit.
  return { column, cardHeight, heroHeight: cardHeight * 2 + GAP, rowHeight: Math.round(cardHeight * 1.25), wide: column * 2 + GAP,
    inner: screenWidth - MARGIN * 2 - SIDE * 2 };
}

// One title size for every card (hero included): two lines, fixed height so
// titles line up across the grid.
export function titleMetrics(cardWidth: number) {
  const size = Math.max(13, Math.round(cardWidth * 0.125));
  const line = Math.ceil(size * 1.12);
  return { size, line, height: line * 2 };
}

// Every card title on two lines: split at the space that leaves the two
// lines closest in length ("Snack Time" -> "Snack" / "Time", "Milk &
// Breakfast" -> "Milk &" / "Breakfast"). One word stays as it is.
export function twoLineTitle(title: string): string {
  const text = title.trim().replace(/\s+/g, ' ');
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index!);
  if (!spaces.length) return text;
  const at = spaces.reduce((best, i) => (Math.abs(text.length - 2 * i) < Math.abs(text.length - 2 * best) ? i : best));
  return `${text.slice(0, at)}\n${text.slice(at + 1)}`;
}

// A money-off tag reads as a discount badge: "₹40 off", "Up to 30%", "33% OFF".
export function isDiscountTag(tag: string): boolean {
  return /\d\s*%|₹\s*\d[\d,]*\s*off\b/i.test(tag);
}
