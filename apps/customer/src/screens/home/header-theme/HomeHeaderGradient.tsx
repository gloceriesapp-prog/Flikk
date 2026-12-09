import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useHeaderTint } from './homeHeaderTheme';

// The ETA, mode switch and search share the same animated top colour.
// The category row owns the lower gradient; no second colour clock here.
export function HomeHeaderGradient() {
  const tint = useHeaderTint();
  const style = useAnimatedStyle(() => ({ backgroundColor: tint.value }));
  return (
    <Animated.View
      testID="home-header-gradient-current"
      pointerEvents="none"
      accessible={false}
      style={[StyleSheet.absoluteFill, style]}
    />
  );
}
