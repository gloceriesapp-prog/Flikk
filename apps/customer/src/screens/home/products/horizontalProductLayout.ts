export const HORIZONTAL_PRODUCT_CARD_GAP = 12;

// About 2.9 cards per phone width: bigger cards and photos, with the next
// card clearly peeking in from the right so the row reads as scrollable.
export function horizontalProductCardWidth(viewportWidth: number): number {
  return Math.min(134, Math.max(104, Math.floor((viewportWidth - 32) / 2.9)));
}
