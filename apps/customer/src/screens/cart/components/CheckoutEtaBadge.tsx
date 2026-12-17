import { memo, useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { Easing, ReduceMotion, runOnJS, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import type { DeliveryWindow } from '../../../utils/deliveryWindow';

// Retro flip clock for the cart's delivery estimate. Drawn on a 182 x 150
// reference canvas and scaled to `width`: charcoal housing, two red split-flap
// digit panels with a centre seam and side hinges, "MINUTES" underneath.
const C = { w: 182, h: 150, radius: 22, pad: 9, panelW: 80, panelH: 102, panelR: 11, seam: 2, digit: 91, label: 21, spacing: 4 };
const GAP = C.w - 2 * C.pad - 2 * C.panelW; // 4
const INK = '#292B2B';
const RED = '#CF2928';
const HALF_FLIP_MS = 200; // two halves: ~400 ms per changed digit
const FONT = { fontWeight: '900' as const, fontStyle: 'italic' as const, fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-black', includeFontPadding: false };

// The clock shows the window's upper bound ("within N minutes"), 1-99.
export function etaClockDigits(window: Pick<DeliveryWindow, 'min' | 'max'>): [string, string] {
  const minutes = Math.min(99, Math.max(1, Math.round(window.max)));
  const text = String(minutes).padStart(2, '0');
  return [text[0], text[1]];
}

export function CheckoutEtaBadge({ window, width = 76 }: { window: Pick<DeliveryWindow, 'min' | 'max'>; width?: number }) {
  const s = width / C.w;
  const [tens, ones] = etaClockDigits(window);
  return <View testID="checkout-eta-badge" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    // Preserve the header's reserved height so the curve and savings don't move.
    style={{ width, height: width }}>
    <View style={{ width, height: C.h * s, borderRadius: C.radius * s, backgroundColor: INK, padding: C.pad * s }}>
    <View style={{ flexDirection: 'row', gap: GAP * s }}>
      <FlipDigit value={tens} s={s} />
      <FlipDigit value={ones} s={s} />
    </View>
    <Text numberOfLines={1} style={[FONT, { color: '#FFFFFF', textAlign: 'center', fontSize: C.label * s, lineHeight: (C.h - C.panelH - 2 * C.pad) * s, letterSpacing: C.spacing * s }]}>
      {translateCopy('Minutes').toUpperCase()}
    </Text>
    </View>
  </View>;
}

// One split-flap panel. On a new value only this panel flips: the old top
// half falls to the seam, then the new bottom half falls from it.
const FlipDigit = memo(function FlipDigit({ value, s }: { value: string; s: number }) {
  const [shown, setShown] = useState(value); // settled face; `value` is the one flipping in
  const angle = useSharedValue(0);           // 0..180 across both halves
  useEffect(() => {
    if (value === shown) return;
    // ReduceMotion.System: with reduced motion the flip jumps straight to its end.
    angle.set(0);
    angle.set(withSequence(
      withTiming(90, { duration: HALF_FLIP_MS, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.System }),
      withTiming(180, { duration: HALF_FLIP_MS, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }, done => {
        if (done) runOnJS(setShown)(value);
      }),
    ));
  }, [value, shown, angle]);
  const next = value;

  const w = C.panelW * s, h = C.panelH * s, half = h / 2, r = C.panelR * s;
  const flipping = shown !== next;
  const topFlap = useAnimatedStyle(() => ({
    opacity: angle.get() < 90 ? 1 : 0,
    transform: [{ perspective: 400 }, { rotateX: `${-Math.min(90, angle.get())}deg` }],
  }));
  const bottomFlap = useAnimatedStyle(() => ({
    opacity: angle.get() >= 90 ? 1 : 0,
    transform: [{ perspective: 400 }, { rotateX: `${180 - Math.max(90, angle.get())}deg` }],
  }));
  const face = (digit: string, part: 'top' | 'bottom') =>
    <View style={{ height: half, overflow: 'hidden', backgroundColor: RED,
      ...(part === 'top' ? { borderTopLeftRadius: r, borderTopRightRadius: r } : { borderBottomLeftRadius: r, borderBottomRightRadius: r }) }}>
      <Text style={[FONT, { position: 'absolute', left: 0, right: 0, top: part === 'top' ? 0 : -half, height: h, lineHeight: h, fontSize: C.digit * s, color: '#FFFFFF', textAlign: 'center' }]}>{digit}</Text>
    </View>;

  return <View style={{ width: w, height: h }}>
    {/* Static faces: new top behind the falling flap, old bottom until covered. */}
    {face(flipping ? next : shown, 'top')}
    {face(shown, 'bottom')}
    {flipping && <>
      <Animated.View style={[styles.flap, { top: 0, height: half, transformOrigin: 'bottom' }, topFlap]}>{face(shown, 'top')}</Animated.View>
      <Animated.View style={[styles.flap, { top: half, height: half, transformOrigin: 'top' }, bottomFlap]}>{face(next, 'bottom')}</Animated.View>
    </>}
    {/* Seam across the centre, and a charcoal hinge on each edge. */}
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: half - (C.seam * s) / 2, height: C.seam * s, backgroundColor: INK }} />
    <View pointerEvents="none" style={[styles.hinge, { left: -3 * s, top: half - 9 * s, width: 6 * s, height: 18 * s, borderRadius: 2 * s }]} />
    <View pointerEvents="none" style={[styles.hinge, { right: -3 * s, top: half - 9 * s, width: 6 * s, height: 18 * s, borderRadius: 2 * s }]} />
  </View>;
});

const styles = StyleSheet.create({
  flap: { position: 'absolute', left: 0, right: 0, backfaceVisibility: 'hidden' },
  hinge: { position: 'absolute', backgroundColor: INK },
});
