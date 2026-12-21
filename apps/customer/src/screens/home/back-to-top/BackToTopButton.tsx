import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, withTiming, type AnimatedStyle, type SharedValue } from 'react-native-reanimated';
import type { ViewStyle } from 'react-native';
import { ArrowUp02Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';

// Shown once the page is this far down (about two screens of shelves).
export const BACK_TO_TOP_AFTER = 1200;

export function shouldShowBackToTop(scrollY: number, navHidden: number) {
  'worklet';
  return scrollY > BACK_TO_TOP_AFTER && navHidden < 0.5;
}

// "Back to top": a dark pill under the pinned search and tabs. It appears
// when you scroll back up from deep in the page (the same moment the bottom
// bar returns), hides while you scroll down or near the top, and a tap
// scrolls smoothly to the top.
// `position` places it (Home: just under the pinned search and tabs).
export function BackToTopButton({ scrollY, navHidden, position, onPress }: { scrollY: SharedValue<number>; navHidden: SharedValue<number>; position: AnimatedStyle<ViewStyle>; onPress: () => void }) {
  const [shown, setShown] = useState(false);
  useAnimatedReaction(() => shouldShowBackToTop(scrollY.value, navHidden.value), (next, previous) => {
    if (next !== previous) runOnJS(setShown)(next);
  });
  const style = useAnimatedStyle(() => ({
    opacity: withTiming(shown ? 1 : 0, { duration: 180 }),
    transform: [{ translateY: withTiming(shown ? 0 : -8, { duration: 180 }) }],
  }), [shown]);
  // Outer view places it (its own transform); inner view fades and lifts it.
  // One view with both styles would lose the placement transform.
  return <Animated.View pointerEvents={shown ? 'box-none' : 'none'} style={[styles.wrap, position]}>
    <Animated.View style={style}>
      <Pressable testID="home-back-to-top" accessibilityRole="button" accessibilityLabel={translateCopy('Back to top')} onPress={onPress} hitSlop={8} style={styles.pill}>
        <Text style={styles.text}>{translateCopy('Back to top')}</Text>
        <AppIcon icon={ArrowUp02Icon} size={15} color="#FFFFFF" strokeWidth={2.2} />
      </Pressable>
    </Animated.View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#16181D', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7,
    shadowColor: '#000000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  text: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
