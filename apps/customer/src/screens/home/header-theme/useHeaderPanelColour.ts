import { HOME_HEADER_BASE } from './homeHeaderPalette';
import { useCustomHeaderTheme } from './useCustomHeaderTheme';
import { useHomeHeaderThemeStore } from './homeHeaderTheme';

// The colour the All header ends on (admin's custom colour when set), so a panel
// under the tabs joins it without a seam.
export function useHeaderPanelColour(): string {
  const custom = useCustomHeaderTheme();
  const own = useHomeHeaderThemeStore((state) => state.stops?.[state.stops.length - 1]);
  if (own) return own;
  return (custom.enabled && (custom.bottomColor || custom.topColor)) || HOME_HEADER_BASE;
}
