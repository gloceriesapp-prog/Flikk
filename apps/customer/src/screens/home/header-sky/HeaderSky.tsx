import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { TabHeaderSky } from '../../../../../../packages/home-content/tabHeaderColors.js';
import { SKY_SCENES } from './skyScenes';
import { SnowNight } from './SnowNight';
import { SunAndClouds } from './SunAndClouds';
import { useSkyMotion } from './useSkyMotion';

// One picture behind the status bar and the delivery header, so there are no seams.
export function HeaderSky({ sky, height, visible }: { sky: TabHeaderSky; height: number; visible: boolean }) {
  const { width } = useWindowDimensions();
  const moving = useSkyMotion(visible);
  const scene = SKY_SCENES[sky];
  const Art = sky === 'night' ? SnowNight : SunAndClouds;
  return (
    <View testID="header-sky" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <LinearGradient {...scene.header} style={StyleSheet.absoluteFill} />
      <Art width={width} height={height} moving={moving} />
    </View>
  );
}
