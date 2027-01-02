import { createContext } from 'react';

// A rail already knows its exact card width. Share that measurement so cards
// can mount their clipped image immediately instead of a second layout pass.
// Unconstrained grids and standalone cards keep their onLayout fallback.
// A band keeps shared cart behaviour while joining the image and details surfaces.
export const ProductCardSurfaceContext = createContext<'standard' | 'band' | 'premium' | 'slide' | 'design'>('standard');
export const ProductCardWidthContext = createContext<number | undefined>(undefined);

// The parent grid/rail owns horizontal spacing. Let the visible card fill its
// slot so an extra inset does not shrink the product photo a second time.
export const PRODUCT_CARD_SIDE_INSET = 0;
export const PRODUCT_CARD_BOTTOM_SPACE = 4;

// Shared text inset keeps card padding and off-screen title measurement aligned.
export const PRODUCT_BAND_TEXT_INSET = 8;

// The short card inside a sliding band: the photo sits in a thin white frame.
export const SLIDE_CARD_FRAME = 4;
export const SLIDE_PHOTO_RATIO = 1.08;

// The card inside a tinted design card (DesignShelfCard): white, with the photo
// on a soft square inside a thin frame.
export const DESIGN_CARD_FRAME = 4;
export const DESIGN_CARD_GAP = 6;
export const DESIGN_CARD_LEAD = 12;
// About 2.7 cards show in a sideways shelf, so it reads as scrollable.
export function designCardWidth(viewportWidth: number): number {
  return Math.min(150, Math.max(112, Math.floor((viewportWidth - 24 - DESIGN_CARD_LEAD - 2 * DESIGN_CARD_GAP) / 2.7)));
}
