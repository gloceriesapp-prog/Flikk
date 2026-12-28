import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, runOnJS, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { CheckoutHeader, type CheckoutHeaderProps } from './CheckoutHeader';

/** The large header scrolls with the cart. Only opacity/translation run per
 * frame on the UI thread; React is notified once when the accessible header swaps.
 * Both headers share the same live ETA, bill and navigation callbacks.
 */
export function CheckoutScrollLayout({ header, children }: { header: CheckoutHeaderProps; children: ReactNode }) {
  const scrollY = useSharedValue(0);
  const [compact, setCompact] = useState(false);
  const onScroll = useAnimatedScrollHandler({ onScroll: event => { scrollY.value = Math.max(0, event.contentOffset.y); } });
  useAnimatedReaction(() => scrollY.value >= 48, (next, previous) => {
    if (next !== previous) runOnJS(setCompact)(next);
  });
  const largeStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [16, 64], [1, 0], Extrapolation.CLAMP),
  }));
  const compactStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [32, 64], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.value, [32, 64], [-8, 0], Extrapolation.CLAMP) }],
  }));
  return <View style={styles.root}>
    <Animated.ScrollView testID="checkout-scroll" keyboardShouldPersistTaps="handled" style={styles.root} onScroll={onScroll}
      scrollEventThrottle={16} bounces={false} overScrollMode="never" contentInsetAdjustmentBehavior="never">
      <Animated.View testID="checkout-expanded-header" style={largeStyle} pointerEvents={compact ? 'none' : 'auto'}
        accessibilityElementsHidden={compact} importantForAccessibility={compact ? 'no-hide-descendants' : 'auto'}>
        <CheckoutHeader {...header} />
      </Animated.View>
      <View style={styles.body}>{children}</View>
    </Animated.ScrollView>
    <Animated.View testID="checkout-compact-header" style={[styles.overlay, compactStyle]} pointerEvents={compact ? 'auto' : 'none'}
      accessibilityElementsHidden={!compact} importantForAccessibility={compact ? 'auto' : 'no-hide-descendants'}>
      <CheckoutHeader {...header} compact />
    </Animated.View>
  </View>;
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { gap: 16, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 16 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 },
});
