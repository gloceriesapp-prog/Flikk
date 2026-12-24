import type { CarouselShape } from '../promo-carousel/carouselLayout';

// Tall deal cards: centred card at 64% width, neighbours peeking in at 86%.
export const DEAL_CARD_SHAPE: CarouselShape = { widthRatio: 0.64, aspect: 1.24, sideScale: 0.86 };
export const MAX_DEAL_CARDS = 8;

// Card colours, cycled: a pale body and the band under the tagline.
export const DEAL_CARD_TINTS: readonly { body: string; band: string }[] = [
  { body: '#E2F3F8', band: '#F9D3E3' },
  { body: '#FFF1D6', band: '#CDEBD6' },
  { body: '#EDE6FA', band: '#FFE0C2' },
];

// Header band stripes (our blue on white), fading to white under the cards.
export const DEALS_STRIPE = { width: 18, color: '#DCE8FF' } as const;
