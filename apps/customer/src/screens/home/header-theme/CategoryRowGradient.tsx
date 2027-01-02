import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SKY_SCENES } from '../header-sky/skyScenes';
import { useHomeHeaderThemeStore } from './homeHeaderTheme';

// The lower half of admin's three-colour header: the middle colour, where the
// delivery header ends, down to the bottom colour under the category tabs.
export function CategoryRowGradient() {
  const stops = useHomeHeaderThemeStore((state) => state.stops);
  const sky = useHomeHeaderThemeStore((state) => state.sky);
  if (sky) {
    return <LinearGradient key={sky} testID="category-row-gradient" pointerEvents="none"
      {...SKY_SCENES[sky].row} style={StyleSheet.absoluteFill} />;
  }
  if (!stops || stops.length < 3) return null;
  return <LinearGradient key={stops.join()} testID="category-row-gradient" pointerEvents="none"
    colors={[stops[1]!, stops[2]!]} style={StyleSheet.absoluteFill} />;
}
