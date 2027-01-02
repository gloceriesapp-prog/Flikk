import { createContext } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

// Set by a sliding band for the product rail inside it: the cards start after
// the title and artwork, then scroll over them.
export interface BandRail {
  lead: number;
  cardWidth: number;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}
export const BandRailContext = createContext<BandRail | null>(null);

// Measured from the reference on a 360 dp screen: 131 dp cards, 8 dp apart,
// starting 192 dp in, so one card and a sliver of the next show at rest.
export const BAND_CARD_GAP = 8;
export const bandLeadWidth = (screenWidth: number) => Math.min(220, Math.round(screenWidth * 0.533));
export const bandCardWidth = (screenWidth: number) => Math.min(144, Math.max(120, Math.round(screenWidth * 0.364)));
