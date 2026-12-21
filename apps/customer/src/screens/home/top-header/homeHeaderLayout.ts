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

// Shrink only the absolute decorative surface, never the list's measured
// header. Crop a little of the dark sky as it folds, keeping its white lower
// edge attached to search rather than exposing a hard coloured seam.
export function homeSkyFrame(offset: number, headerHeight: number, top: number) {
  'worklet';
  const expanded = Math.max(HOME_TILE_STRIP, headerHeight);
  const travel = Math.min(Math.max(0, offset), expanded - HOME_TILE_STRIP);
  const height = top + expanded - travel;
  const crop = travel * 0.35;
  return { height, translateY: -crop, scaleY: (height + crop) / (top + expanded) };
}
