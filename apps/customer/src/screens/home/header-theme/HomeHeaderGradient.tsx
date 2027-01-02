import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { headerHexWithOpacity } from '../../../../../../packages/home-content/headerTheme.js';
import { AppImage as Image } from '../../../components/AppImage';
import { CampaignTint } from '../campaign-cards/CampaignTint';
import { useCampaignTintStore } from '../campaign-cards/campaignTintStore';
import { HOME_HEADER_COLOR, useHomeHeaderThemeStore } from './homeHeaderTheme';
import {
  ALL_HEADER_GRADIENT,
  ALL_HEADER_GRADIENT_LOCATIONS,
  EMERALD_NIGHT_GRADIENT,
  EMERALD_NIGHT_LOCATIONS,
  EMERALD_NIGHT_PALETTE,
  HOME_TAB_PALETTES,
  MEAT_HEADER_GRADIENT,
  MEAT_HEADER_GRADIENT_LOCATIONS,
  paletteForHeaderColor,
} from './homeHeaderPalette';
import { useCustomHeaderTheme } from './useCustomHeaderTheme';

// The ETA, mode switch and search share the same top colour.
// When the admin enables a custom header theme (Admin -> Header & verticals),
// its colors, background image, overlay tint, and text contrast apply cleanly.
export function HomeHeaderGradient() {
  const color = useHomeHeaderThemeStore((state) => state.color ?? HOME_HEADER_COLOR);
  const stops = useHomeHeaderThemeStore((state) => state.stops);
  const setCustomTextMode = useHomeHeaderThemeStore((state) => state.setCustomTextMode);
  const custom = useCustomHeaderTheme();

  // Campaign colours bring their own text contrast.
  const campaign = useCampaignTintStore((state) => state.active);
  useEffect(() => {
    setCustomTextMode(custom.enabled && !campaign ? custom.textMode : 'auto');
  }, [custom.enabled, custom.textMode, campaign, setCustomTextMode]);

  const skin = useCampaignTintStore((state) => !!state.skin);
  const palette = paletteForHeaderColor(color);
  // A category's own colours win over the all-category header theme.
  const topColor = stops?.[0] ?? ((custom.enabled && custom.topColor) || palette.header);
  const bottomColor = (custom.enabled && custom.bottomColor) || palette.headerTo || palette.bottom;
  const hasCustomColors = !stops && custom.enabled && Boolean(custom.topColor || custom.bottomColor);
  const hasCustomImage = !skin && custom.enabled && Boolean(custom.imageUrl);

  const builtInColors = hasCustomColors
    ? ([topColor, bottomColor] as const)
    : palette === EMERALD_NIGHT_PALETTE
      ? EMERALD_NIGHT_GRADIENT
      : palette === HOME_TAB_PALETTES.all
        ? ALL_HEADER_GRADIENT
        : palette === HOME_TAB_PALETTES.meat
          ? MEAT_HEADER_GRADIENT
          : ([palette.header, palette.headerTo ?? palette.bottom] as const);

  const builtInLocations = hasCustomColors
    ? undefined
    : palette === EMERALD_NIGHT_PALETTE
      ? EMERALD_NIGHT_LOCATIONS
      : palette === HOME_TAB_PALETTES.all
        ? ALL_HEADER_GRADIENT_LOCATIONS
        : palette === HOME_TAB_PALETTES.meat
          ? MEAT_HEADER_GRADIENT_LOCATIONS
          : undefined;

  // Admin's blend: top to middle here; CategoryRowGradient carries on to the bottom.
  const colors = stops && stops.length > 1 ? ([stops[0], stops[1]] as [string, string]) : builtInColors;
  const locations = stops ? undefined : builtInLocations;
  const showGradient = stops
    ? stops.length > 1
    : hasCustomColors || Boolean(palette.headerTo && palette.headerTo !== palette.header);

  return (
    <View
      testID="home-header-gradient-current"
      pointerEvents="none"
      accessible={false}
      style={[StyleSheet.absoluteFill, { backgroundColor: topColor }]}
    >
      {showGradient && (
        <LinearGradient
          // Android can keep painting the old colours when only the props change.
          key={colors.join()}
          testID="home-header-sky"
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          colors={colors}
          locations={locations}
          style={StyleSheet.absoluteFill}
        />
      )}
      {hasCustomImage && custom.imageUrl ? (
        <>
          <Image
            testID="home-header-custom-image"
            source={{ uri: custom.imageUrl }}
            contentFit={custom.resizeMode}
            style={StyleSheet.absoluteFill}
          />
          {custom.overlayOpacity > 0 ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: headerHexWithOpacity(
                    custom.overlayColor,
                    custom.overlayOpacity,
                  ),
                },
              ]}
            />
          ) : null}
        </>
      ) : null}
      <CampaignTint />
    </View>
  );
}
