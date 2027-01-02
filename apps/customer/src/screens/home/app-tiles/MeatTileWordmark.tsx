import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, {
  cancelAnimation, Easing, interpolate, Extrapolation, ReduceMotion,
  useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { APP_FONT } from '../../../theme/fonts';

// Fixed bounds keep the tile steady while only its second line turns.
export function MeatTileWordmark() {
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [reduced, setReduced] = useState(true);
  const phase = useSharedValue(0);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduced(value); });
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    const state = AppState.addEventListener('change', value => setActive(value === 'active'));
    return () => { mounted = false; motion.remove(); state.remove(); };
  }, []);
  useEffect(() => {
    cancelAnimation(phase);
    phase.value = 0;
    if (focused && active && !reduced) {
      const timing = { duration: 650, easing: Easing.inOut(Easing.cubic), reduceMotion: ReduceMotion.System };
      phase.value = withRepeat(withSequence(
        withDelay(2600, withTiming(1, timing)),
        withDelay(2600, withTiming(2, timing)),
        withTiming(0, { duration: 0 }),
      ), -1, false, undefined, ReduceMotion.System);
    }
    return () => cancelAnimation(phase);
  }, [active, focused, phase, reduced]);
  return <View style={styles.mark} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Text numberOfLines={1} maxFontSizeMultiplier={1} style={styles.fixed}>Meat &</Text>
    <View style={styles.window}>
      <TurningWord word="Seafood" at={0} phase={phase} />
      <TurningWord word="Poultry" at={1} phase={phase} />
      <TurningWord word="Seafood" at={2} phase={phase} />
    </View>
  </View>;
}
function TurningWord({ word, at, phase }: { word: string; at: number; phase: { value: number } }) {
  const turn = useAnimatedStyle(() => {
    const distance = phase.value - at;
    return {
      opacity: interpolate(distance, [-1, -0.45, 0, 0.45, 1], [0, 0, 1, 0, 0], Extrapolation.CLAMP),
      transform: [
        { perspective: 240 },
        { translateY: interpolate(distance, [-1, 0, 1], [12, 0, -12], Extrapolation.CLAMP) },
        { rotateX: `${interpolate(distance, [-1, 0, 1], [-65, 0, 65], Extrapolation.CLAMP)}deg` },
      ],
    };
  });
  return <Animated.Text numberOfLines={1} maxFontSizeMultiplier={1} style={[styles.word, turn]}>{word}</Animated.Text>;
}
const styles = StyleSheet.create({
  mark: { alignItems: 'center', width: '100%' },
  fixed: { fontFamily: APP_FONT.extrabold, fontSize: 14, lineHeight: 17, color: '#000000', includeFontPadding: false, letterSpacing: -0.3 },
  window: { width: '100%', height: 22, overflow: 'hidden', alignItems: 'center' },
  word: { position: 'absolute', top: 0, fontFamily: APP_FONT.extrabold, fontSize: 15, lineHeight: 21, color: '#000000', includeFontPadding: false, letterSpacing: -0.3, backfaceVisibility: 'hidden' },
});
