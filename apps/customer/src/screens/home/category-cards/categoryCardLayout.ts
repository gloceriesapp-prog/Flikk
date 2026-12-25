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
