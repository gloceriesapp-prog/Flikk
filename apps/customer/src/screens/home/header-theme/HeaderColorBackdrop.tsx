import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const CROSS_FADE_MS = 180;

/**
 * GPU-only opacity cross-fade between header colors.
 * Avoids animating hex strings with Reanimated's withTiming inside JS store
 * subscribers (which can lag or stick on Android during heavy tab mounts).
 */
export function HeaderColorBackdrop({ color }: { color: string }) {
  const [pair, setPair] = useState({ prev: color, current: color });
  const progress = useSharedValue(1);

  if (pair.current !== color) {
    setPair({ prev: Platform.OS === 'android' ? color : pair.current, current: color });
  }

  useEffect(() => {
    if (pair.prev === pair.current || Platform.OS === 'android') {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: CROSS_FADE_MS,
      easing: Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
  }, [pair.prev, pair.current, progress]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    backgroundColor: pair.current,
  }));

  return (
    <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: pair.prev }]} />
      <Animated.View style={[StyleSheet.absoluteFill, fadeStyle]} />
    </View>
  );
}
