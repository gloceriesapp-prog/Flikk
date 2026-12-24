import { createContext } from 'react';

// A rail already knows its exact card width. Share that measurement so cards
// can mount their clipped image immediately instead of a second layout pass.
// Unconstrained grids and standalone cards keep their onLayout fallback.
// A band keeps shared cart behaviour while joining the image and details surfaces.
export const ProductCardSurfaceContext = createContext<'standard' | 'band' | 'premium'>('standard');
export const ProductCardWidthContext = createContext<number | undefined>(undefined);

// The parent grid/rail owns horizontal spacing. Let the visible card fill its
// slot so an extra inset does not shrink the product photo a second time.
export const PRODUCT_CARD_SIDE_INSET = 0;
export const PRODUCT_CARD_BOTTOM_SPACE = 4;

// Shared text inset keeps card padding and off-screen title measurement aligned.
export const PRODUCT_BAND_TEXT_INSET = 8;
