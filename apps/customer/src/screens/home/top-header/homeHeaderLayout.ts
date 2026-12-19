import { createContext } from 'react';

export const HomeHeaderHeightContext = createContext(0);

export function homeHeaderTranslation(offset: number, height: number) {
  'worklet';
  if (offset <= 0 || height <= 0) return 0;
  return -Math.min(height, offset);
}

// Height of the pinned pill strip Home's tiles fold into (HomeCompactTiles).
// Home's content starts under it, so search pins just below the pills.
export const HOME_TILE_STRIP = 44;
