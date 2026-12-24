import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { headerHexWithOpacity } from '../../../../../../packages/home-content/headerTheme.js';
import { AppImage as Image } from '../../../components/AppImage';
import { HOME_HEADER_COLOR, useHeaderTint, useHomeHeaderThemeStore } from './homeHeaderTheme';
import { HeaderColorBackdrop } from './HeaderColorBackdrop';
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

// The ETA, mode switch and search share the same animated top colour.
// When the admin enables a custom header theme (Admin -> Header & verticals),
// its colors, background image, overlay tint, and text contrast apply cleanly.
export function HomeHeaderGradient() {
  const tint = useHeaderTint();
  const style = useAnimatedStyle(() => ({ backgroundColor: tint.value }));
  const color = useHomeHeaderThemeStore((state) => state.color ?? HOME_HEADER_COLOR);
  const setCustomTextMode = useHomeHeaderThemeStore((state) => state.setCustomTextMode);
  const custom = useCustomHeaderTheme();

  useEffect(() => {
    setCustomTextMode(custom.enabled ? custom.textMode : 'auto');
  }, [custom.enabled, custom.textMode, setCustomTextMode]);

  const palette = paletteForHeaderColor(color);
  const topColor = (custom.enabled && custom.topColor) || palette.header;
  const bottomColor = (custom.enabled && custom.bottomColor) || palette.headerTo || palette.bottom;
  const hasCustomColors = custom.enabled && Boolean(custom.topColor || custom.bottomColor);
  const hasCustomImage = custom.enabled && Boolean(custom.imageUrl);

  const colors = hasCustomColors
    ? ([topColor, bottomColor] as const)
    : palette === EMERALD_NIGHT_PALETTE
      ? EMERALD_NIGHT_GRADIENT
      : palette === HOME_TAB_PALETTES.all
        ? ALL_HEADER_GRADIENT
        : palette === HOME_TAB_PALETTES.meat
          ? MEAT_HEADER_GRADIENT
          : ([palette.header, palette.headerTo ?? palette.bottom] as const);

  const locations = hasCustomColors
    ? undefined
    : palette === EMERALD_NIGHT_PALETTE
      ? EMERALD_NIGHT_LOCATIONS
      : palette === HOME_TAB_PALETTES.all
        ? ALL_HEADER_GRADIENT_LOCATIONS
        : palette === HOME_TAB_PALETTES.meat
          ? MEAT_HEADER_GRADIENT_LOCATIONS
          : undefined;

  const showGradient =
    hasCustomColors || Boolean(palette.headerTo && palette.headerTo !== palette.header);

  return (
    <Animated.View
      testID="home-header-gradient-current"
      pointerEvents="none"
      accessible={false}
      style={[StyleSheet.absoluteFill, style]}
    >
      <HeaderColorBackdrop color={topColor} />
      {showGradient && (
        <LinearGradient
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
    </Animated.View>
  );
}
