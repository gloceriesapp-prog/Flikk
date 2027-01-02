import { paletteForHeaderColor } from './homeHeaderPalette';
import { HOME_HEADER_COLOR, useHomeHeaderThemeStore } from './homeHeaderTheme';

// The header's colours as plain React values. Every header surface paints
// from these, so they all change in the same commit. Colours set through
// Reanimated could stay stale on Android after a category switch.
export function useHeaderColors() {
  const color = useHomeHeaderThemeStore((state) => state.color ?? HOME_HEADER_COLOR);
  const stops = useHomeHeaderThemeStore((state) => state.stops);
  const bottom = stops?.[stops.length - 1] ?? paletteForHeaderColor(color).bottom;
  // Where the delivery header hands over to the search row.
  return { top: color, mid: stops ? stops[1] ?? color : bottom, bottom };
}
