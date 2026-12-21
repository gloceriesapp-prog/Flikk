// Geometry for the Fresh card carousel: one card centred, its neighbours
// peeking in at each edge, slightly smaller, sliding one card at a time.
export const CARD_WIDTH_RATIO = 0.78;
export const CARD_ASPECT = 0.66; // height / width
// Visible gap between cards; side cards are pulled in by what scaling shrinks.
export const CARD_GAP = 10;
export const CARD_RADIUS = 20;
export const SIDE_CARD_SCALE = 0.9;
export const AUTO_ADVANCE_MS = 4000;
// The cards repeat this many times so the row can loop in both directions.
export const LOOP_COPIES = 3;

export interface CarouselShape { widthRatio: number; aspect: number; sideScale: number }
export const PROMO_SHAPE: CarouselShape = { widthRatio: CARD_WIDTH_RATIO, aspect: CARD_ASPECT, sideScale: SIDE_CARD_SCALE };

export function carouselMetrics(screenWidth: number, shape: CarouselShape = PROMO_SHAPE) {
  const cardWidth = Math.round(screenWidth * shape.widthRatio);
  return {
    cardWidth,
    cardHeight: Math.round(cardWidth * shape.aspect),
    interval: cardWidth + CARD_GAP,
    sideInset: (screenWidth - cardWidth) / 2,
    // How far a side card moves towards the centre so its scaled edge keeps CARD_GAP.
    sidePull: (cardWidth * (1 - shape.sideScale)) / 2,
  };
}

// After a slide lands outside the middle copy, the same card in the middle
// copy, so the row never reaches an end.
export function loopIndex(index: number, count: number) {
  if (count <= 1) return index;
  const card = ((index % count) + count) % count;
  return count + card;
}
