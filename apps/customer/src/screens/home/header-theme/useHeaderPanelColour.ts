import { HOME_HEADER_BASE } from './homeHeaderPalette';
import { useCustomHeaderTheme } from './useCustomHeaderTheme';

// The colour the All header ends on (admin's custom colour when set), so a panel
// under the tabs joins it without a seam.
export function useHeaderPanelColour(): string {
  const custom = useCustomHeaderTheme();
  return (custom.enabled && (custom.bottomColor || custom.topColor)) || HOME_HEADER_BASE;
}
