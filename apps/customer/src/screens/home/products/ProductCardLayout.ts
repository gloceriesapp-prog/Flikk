import { createContext } from 'react';

// A rail already knows its exact card width. Share that measurement so cards
// can mount their clipped image immediately instead of a second layout pass.
// Unconstrained grids and standalone cards keep their onLayout fallback.
export const ProductCardWidthContext = createContext<number | undefined>(undefined);
