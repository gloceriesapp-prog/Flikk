import { useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

// An overlay avoids continuously snapshotting an animated Google Maps marker.
// Its centre is the same screen point used by the selected pin and map padding.
export function LocationPulse({ active }: { active: boolean }) {
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const progress = useSharedValue(0);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (active && foreground) {
      progress.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }), -1, false, undefined, ReduceMotion.System);
    } else {
      cancelAnimation(progress);
      progress.value = 0;
    }
    return () => cancelAnimation(progress);
  }, [active, foreground, progress]);
  const pulse = useAnimatedStyle(() => ({ opacity: 0.22 * (1 - progress.value), transform: [{ scale: 0.65 + progress.value * 0.45 }] }));
  return <View testID="live-location-pulse" pointerEvents="none" style={styles.root}>
    <View style={styles.halo} />
    <Animated.View style={[styles.ripple, pulse]} />
    <View style={styles.inner} />
    <View style={styles.dot} />
  </View>;
}
const styles = StyleSheet.create({
  root: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  halo: { ...StyleSheet.absoluteFill, borderRadius: 42, backgroundColor: 'rgba(47,95,232,0.14)' },
  ripple: { ...StyleSheet.absoluteFill, borderRadius: 42, backgroundColor: '#2F5FE8' },
  inner: { width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(47,95,232,0.45)' },
  dot: { position: 'absolute', width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: '#FFFFFF', backgroundColor: '#2F5FE8' },
});
