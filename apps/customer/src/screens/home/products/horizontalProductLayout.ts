export const HORIZONTAL_PRODUCT_CARD_GAP = 16;

// Three full cards and a slice of the fourth, so the row reads as
// scrollable. The reference has a gap about 15% of a card's width.
export const HORIZONTAL_VISIBLE_CARDS = 3.1;
export function horizontalProductCardWidth(viewportWidth: number): number {
  return Math.min(134, Math.max(96, Math.floor((viewportWidth - 16 - 3 * HORIZONTAL_PRODUCT_CARD_GAP) / HORIZONTAL_VISIBLE_CARDS)));
}
