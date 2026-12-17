// Sizes for the Home category card row (measured on a 402pt-wide phone):
// small tall cards, title top-left, round arrow under it, photo at the bottom.
export const CATEGORY_CARD = {
  width: 106,
  height: 135,
  gap: 14,
  inset: 16,
  radius: 16,
  padding: 10,
  arrow: 18,
} as const;
export const MAX_CATEGORY_CARDS = 10;

// Soft pastel pairs (top -> bottom), cycled across the row.
export const CATEGORY_CARD_TINTS: readonly (readonly [string, string])[] = [
  ['#F1E4F7', '#E3CDEE'], // lavender
  ['#DCEBFA', '#BFD9F3'], // sky
  ['#FDEBDD', '#F8D6BC'], // peach
  ['#E1F3DF', '#C6E6C2'], // mint
  ['#FFF1CC', '#FBE0A0'], // butter
  ['#FBE1E6', '#F4C3CD'], // rose
];
