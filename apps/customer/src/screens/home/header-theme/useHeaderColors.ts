import { paletteForHeaderColor } from './homeHeaderPalette';
import { HOME_HEADER_COLOR, useHomeHeaderThemeStore } from './homeHeaderTheme';

// The header's two colours as plain React values. Every header surface paints
// from these, so they all change in the same commit. Colours set through
// Reanimated could stay stale on Android after a category switch.
export function useHeaderColors() {
  const color = useHomeHeaderThemeStore((state) => state.color ?? HOME_HEADER_COLOR);
  const stops = useHomeHeaderThemeStore((state) => state.stops);
  return { top: color, bottom: stops?.[stops.length - 1] ?? paletteForHeaderColor(color).bottom };
}
