export const HORIZONTAL_PRODUCT_CARD_GAP = 16;

// Where a row's first card starts, in line with the section heading.
const LEAD = 16;
// Three full cards and a clear slice of the fourth (about a fifth of it, as in
// the reference), so the row reads as scrollable on every phone width.
export const HORIZONTAL_VISIBLE_CARDS = 3.2;
export function horizontalProductCardWidth(viewportWidth: number): number {
  const width = Math.floor((viewportWidth - LEAD - 3 * HORIZONTAL_PRODUCT_CARD_GAP) / HORIZONTAL_VISIBLE_CARDS);
  // 80 keeps the slice on a 320 dp phone; tablets show more cards, not huge ones.
  return Math.min(134, Math.max(80, width));
}
