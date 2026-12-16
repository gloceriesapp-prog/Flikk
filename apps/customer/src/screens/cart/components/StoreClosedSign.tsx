import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';

// Same canvas, native typography and dimensions as CheckoutEtaBadge. Only the
// two clipped red faces rotate; the housing, seam and hinges stay stationary.
const C = { w: 182, h: 150, pad: 9, panelH: 102, radius: 22, panelR: 11 };
const INK = '#292B2B';
const RED = '#CF2928';
const FONT = { fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-black', fontWeight: '900' as const, fontStyle: 'italic' as const, includeFontPadding: false };

export function StoreClosedSign({ width = 74 }: { width?: number }) {
  useLanguageRender();
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 180 : 0);
  useEffect(() => {
    if (reduced) { progress.set(180); return; }
    progress.set(0);
    progress.set(withDelay(150, withSequence(
      withTiming(90, { duration: 220, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.System }),
      withTiming(178, { duration: 230, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }),
      withTiming(180, { duration: 100, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }),
    )));
    return () => { cancelAnimation(progress); };
  }, [progress, reduced]);
  const upper = useAnimatedStyle(() => ({
    opacity: progress.get() < 90 ? 1 : 0,
    transform: [{ perspective: 400 }, { rotateX: `${-Math.min(90, progress.get())}deg` }],
  }));
  const lower = useAnimatedStyle(() => ({
    opacity: progress.get() >= 90 ? 1 : 0,
    transform: [{ perspective: 400 }, { rotateX: `${180 - Math.max(90, progress.get())}deg` }],
  }));
  const shade = useAnimatedStyle(() => ({ opacity: progress.get() < 90 ? progress.get() / 300 : (180 - progress.get()) / 300 }));
  const s = width / C.w, h = C.panelH * s, half = h / 2;
  const closed = translateUI('ui.store_closed_sign', undefined, "Sorry, we're closed");
  const word = translateUI('ui.store_closed_sign_word', undefined, 'CLOSED');
  const face = (part: 'top' | 'bottom', text: boolean) => <View style={{ height: half, overflow: 'hidden', backgroundColor: RED }}>
    {text && <Text numberOfLines={1} style={[FONT, { position: 'absolute', left: 0, right: 0, top: part === 'top' ? 0 : -half, height: h, lineHeight: h, fontSize: 37 * s, color: '#FFFFFF', textAlign: 'center' }]}>{word}</Text>}
  </View>;
  return <View style={styles.root} accessible accessibilityRole="text" accessibilityLabel={closed}>
    <View testID="store-closed-board" style={{ width, height: C.h * s, padding: C.pad * s, borderRadius: C.radius * s, backgroundColor: INK }}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: h, borderRadius: C.panelR * s, overflow: 'hidden' }}>
        {face('top', true)}
        {face('bottom', false)}
        <Animated.View style={[styles.flap, { top: 0, height: half, transformOrigin: 'bottom' }, upper]}>{face('top', false)}<Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} /></Animated.View>
        <Animated.View style={[styles.flap, { top: half, height: half, transformOrigin: 'top' }, lower]}>{face('bottom', true)}<Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} /></Animated.View>
        <View style={{ position: 'absolute', left: 0, right: 0, top: half - s, height: 2 * s, backgroundColor: INK }} />
        {[true, false].map(left => <View key={String(left)} style={{ position: 'absolute', ...(left ? { left: 0 } : { right: 0 }), top: half - 9 * s, width: 5 * s, height: 18 * s, borderRadius: 2 * s, backgroundColor: INK }} />)}
      </View>
      <Text numberOfLines={1} style={[FONT, { fontSize: 15 * s, lineHeight: 30 * s, letterSpacing: 3 * s, color: '#FFFFFF', textAlign: 'center' }]}>{translateUI('ui.store_status', undefined, 'STORE STATUS')}</Text>
    </View>
  </View>;
}
const styles = StyleSheet.create({
  root: { alignItems: 'center' },
  flap: { position: 'absolute', left: 0, right: 0, backfaceVisibility: 'hidden' },
  shade: { backgroundColor: '#000000' },
});
