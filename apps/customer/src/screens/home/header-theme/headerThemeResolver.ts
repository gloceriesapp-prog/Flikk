import type { VerticalConfig } from '../../../../../../packages/home-content/verticals.js';
import type { TileView } from '../app-tiles/appTiles';
import { EMERALD_NIGHT_PALETTE, TILE_HEADER_TINTS, isLightHeaderColor, paletteForHeaderColor } from './homeHeaderPalette';
import { headerColorFor } from './homeHeaderTheme';

export interface ResolvedHeaderTheme {
  /** Primary header background color (matches status strip and top header). */
  color: string;
  /** Lower tint shared by search bar row and quick-category row. */
  bottom: string;
  /** Admin's gradient for this view, null for the built-in look. */
  stops: string[] | null;
  /** Status bar strip color. */
  strip: string;
  /** Accent color for active pills/actions. */
  accent: string;
  /** True when the header surface is light and requires dark ink text/icons. */
  isLight: boolean;
  /** True only when the active view should show Meat & Seafood delivery ETA. */
  isMeatScope: boolean;
  /** True only on Glo Now All when the returning-shopper sky is active. */
  showEmeraldNight: boolean;
}

export interface HeaderThemeInput {
  tile: VerticalConfig['id'];
  tileView?: TileView;
  activeVertical: VerticalConfig;
  activeTab?: { name: string; contentKey?: string; festival?: { headerColor?: string | null } };
  sweets: boolean;
  udupi: boolean;
  emeraldNightEligible: boolean;
  ownsHeader: boolean;
  /** Optional active carousel card tint reported by PujaCarousel (Puja only). */
  pujaCardColor?: string | null;
  /** Admin's colours for the picked category, top to bottom. */
  adminColors?: string[] | null;
}

/**
 * Single pure source of truth for the Home header surface, text contrast,
 * Emerald Night sky, and delivery-estimate scope.
 *
 * All consumers (status bar, AppTopHeader, HomeScrollingHeader, search strip,
 * and LocationSelector) derive from this result so they can never disagree.
 */
export function resolveHeaderTheme({
  tile,
  tileView,
  activeVertical,
  activeTab,
  sweets,
  udupi,
  emeraldNightEligible,
  ownsHeader,
  pujaCardColor,
  adminColors,
}: HeaderThemeInput): ResolvedHeaderTheme {
  const stops = !udupi && !tileView && adminColors?.length ? adminColors : null;
  const showEmeraldNight =
    !stops && ownsHeader && emeraldNightEligible && !udupi && !sweets && !activeTab && !tileView && tile === 'glo-now';

  const baseColor = headerColorFor({
    udupi,
    preorder: false,
    tabName: sweets ? 'Sweets' : activeTab?.name,
    tabKey: sweets ? 'sweets' : activeTab?.contentKey,
    tabHeaderColor: activeTab?.festival?.headerColor,
  });

  const isMeatTab =
    !tileView &&
    !udupi &&
    (activeTab?.contentKey === 'meat' ||
      ['meat', 'non veg', 'meat & fish'].includes(activeTab?.name.trim().toLowerCase() ?? ''));

  let sectionColor: string;
  if (tileView === 'puja' && pujaCardColor && /^#[0-9a-f]{6}$/i.test(pujaCardColor)) {
    sectionColor = pujaCardColor;
  } else if (tileView) {
    sectionColor = activeVertical.palette.pageHeader ?? TILE_HEADER_TINTS[tileView];
  } else if (
    activeVertical.palette.pageHeader &&
    !udupi &&
    !sweets &&
    (!activeTab || activeTab.contentKey === activeVertical.categories.linkedContentKey)
  ) {
    sectionColor = activeVertical.palette.pageHeader;
  } else {
    sectionColor = baseColor;
  }

  const color = stops?.[0] ?? (showEmeraldNight ? EMERALD_NIGHT_PALETTE.header : sectionColor);
  const palette = paletteForHeaderColor(color);
  return {
    color,
    bottom: stops?.[stops.length - 1] ?? palette.bottom,
    stops,
    strip: palette.strip,
    accent: palette.accent,
    isLight: isLightHeaderColor(color),
    isMeatScope: isMeatTab,
    showEmeraldNight,
  };
}
