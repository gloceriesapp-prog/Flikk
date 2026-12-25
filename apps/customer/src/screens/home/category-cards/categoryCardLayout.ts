// Proportions measured from the Noon reference, so three cards and the edge of
// a fourth show on any phone width.
export const CATEGORY_CARD = {
  radius: 18,
  padding: 6,
  // Gradient ring, then a white gap, around each card.
  ring: 2,
  ringGap: 2.5,
  ringColors: ['#FFC531', '#FF6A2B'] as const,
} as const;

export function categoryCardSize(screenWidth: number) {
  const width = Math.round(screenWidth * 0.2765);
  return { width, height: Math.round(width * 1.27), gap: Math.round(screenWidth * 0.024), inset: Math.round(screenWidth * 0.033) };
}

export const MAX_CATEGORY_CARDS = 10;

export interface CategoryCardTint {
  colors: readonly [string, string];
  textTheme: 'dark' | 'light';
}

export const CATEGORY_CARD_TINTS: readonly CategoryCardTint[] = [
  { colors: ['#FFD131', '#FFB400'], textTheme: 'dark' },
  { colors: ['#002F6C', '#0A5EB0'], textTheme: 'light' },
  { colors: ['#B84A00', '#EE6C12'], textTheme: 'light' },
  { colors: ['#B2E2E8', '#D8F0F2'], textTheme: 'dark' },
  { colors: ['#F1E4F7', '#E3CDEE'], textTheme: 'dark' },
  { colors: ['#DDF2DC', '#BFE4BC'], textTheme: 'dark' },
];
