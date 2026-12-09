import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import type { HeaderDeliveryStatus } from './headerDeliveryStatus';
import { HighDemandBadge, RainNearbyBadge } from './HighDemandBadge';
import { APP_FONT } from '../../../theme/fonts';

// Shared across Home/category header mounts; a new app launch resets it.
let introPlayed = false;
const HOLD_MS = 1500;
const COLLAPSE_MS = 420;

export function DeliveryHeading({ minutes, maxMinutes, light, highDemand = false, rainNearby = false, status = 'normal' }: { minutes: number; maxMinutes?: number; light: boolean; highDemand?: boolean; rainNearby?: boolean; status?: HeaderDeliveryStatus }) {
  useLanguageRender();
  const [introComplete, setIntroComplete] = useState(introPlayed);
  const [estimateWidth, setEstimateWidth] = useState(0);
  const measureEstimate = useCallback((width: number) => setEstimateWidth(Math.ceil(width)), []);
  const finishIntro = useCallback(() => setIntroComplete(true), []);
  const extraRainRow = Platform.OS === 'android' && highDemand && rainNearby;
  if (status === 'on_hold' || status === 'unavailable') return <Text accessibilityRole="header" style={[styles.text, { color: light ? '#000000' : '#FFFFFF' }]}>{status === 'on_hold' ? translateUI("ui.abb83fdc04ce86b9", undefined, "Delivery on hold") : translateUI("ui.3848efcfecee07a6", undefined, "Currently unavailable")}</Text>;
  return <View>
    <View testID="home-delivery-status-row" style={[styles.heading, Platform.OS === 'android' && styles.androidHeading]}>
    <View testID="home-delivery-estimate" style={[styles.estimate, Platform.OS === 'android' && styles.androidEstimate, { width: introComplete && estimateWidth > 0 ? estimateWidth : '100%' }]}><DeliveryEstimate minutes={minutes} maxMinutes={maxMinutes} light={light} settled={introComplete} onIntroComplete={finishIntro} onFullWidth={measureEstimate} /></View>
    {highDemand && introComplete && estimateWidth > 0 && <HighDemandBadge />}
    {rainNearby && !extraRainRow && introComplete && estimateWidth > 0 && <RainNearbyBadge />}
    </View>
    {extraRainRow && introComplete && estimateWidth > 0 && <View style={styles.extraStatus}><RainNearbyBadge /></View>}
  </View>;
}

function DeliveryEstimate({ minutes, maxMinutes, light, settled, onIntroComplete, onFullWidth }: { minutes: number; maxMinutes?: number; light: boolean; settled: boolean; onIntroComplete: () => void; onFullWidth: (width: number) => void }) {
  useLanguageRender();
  const focused = useIsFocused();
  const reducedMotion = useReducedMotion();
  const progress = useSharedValue(introPlayed || reducedMotion ? 1 : 0);
  const brandWidth = useSharedValue(0);
  const shortWidth = useSharedValue(0);
  const fullWidth = useSharedValue(0);
  const [sizes, setSizes] = useState({ brand: 0, short: 0, full: 0, available: 0 });
  const ready = sizes.brand > 0 && sizes.short > 0 && sizes.full > 0 && sizes.available > 0;
  const fits = Math.max(sizes.brand + sizes.short, sizes.full) <= sizes.available;
  const color = light ? '#000000' : '#FFFFFF';
  const minuteLabel = maxMinutes && maxMinutes > minutes ? `${minutes}–${maxMinutes}` : minutes;
  const shortLabel = `in ${minuteLabel} min`;
  const fullLabel = `In ${minuteLabel} minutes`;


  useEffect(() => {
    if (!ready || !focused) return;
    if (introPlayed || reducedMotion || !fits) {
      progress.value = 1;
      onIntroComplete();
      return;
    }
    if (AppState.currentState !== 'active') return;
    introPlayed = true;
    progress.value = 0;
    progress.value = withDelay(HOLD_MS, withTiming(1, { duration: COLLAPSE_MS, easing: Easing.inOut(Easing.cubic) }, finished => {
      if (finished) runOnJS(onIntroComplete)();
    }));
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        cancelAnimation(progress);
        progress.value = 1;
        onIntroComplete();
      }
    });
    return () => {
      subscription.remove();
      cancelAnimation(progress);
      progress.value = 1;
    };
  }, [ready, focused, fits, reducedMotion, progress, onIntroComplete]);

  const brandClip = useAnimatedStyle(() => ({ width: brandWidth.value * (1 - progress.value) }));
  // Shift the text under its left clipping edge: its leftmost letters leave
  // first, while the delivery estimate smoothly moves into the freed space.
  const brandText = useAnimatedStyle(() => ({ transform: [{ translateX: -brandWidth.value * progress.value }], opacity: 1 - progress.value }));
  const estimateWidth = useAnimatedStyle(() => ({ width: shortWidth.value + (fullWidth.value - shortWidth.value) * progress.value }));
  const shortOpacity = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  const fullOpacity = useAnimatedStyle(() => ({ opacity: progress.value }));
  const measure = (key: 'brand' | 'short' | 'full' | 'available', width: number) => {
    if (key === 'brand') brandWidth.value = width;
    if (key === 'short') shortWidth.value = width;
    if (key === 'full') { fullWidth.value = width; onFullWidth(Math.ceil(width) + 2); }
    setSizes(previous => Math.abs(previous[key] - width) < 0.5 ? previous : { ...previous, [key]: width });
  };

  return (
    <View testID="home-delivery-heading" accessible accessibilityLabel={translateUI("ui.7b88ce865e7cd665", {value1: minuteLabel}, "Delivery in {value1} minutes")}
      onLayout={event => measure('available', event.nativeEvent.layout.width)} style={styles.container}>
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.measurements}>
        <Text style={styles.text} onLayout={event => measure('brand', event.nativeEvent.layout.width)}>{translateUI("ui.2360c6072a08b4ce", undefined, "Gloceries ")}</Text>
        <Text style={styles.text} onLayout={event => measure('short', event.nativeEvent.layout.width)}>{shortLabel}</Text>
        <Text style={styles.text} onLayout={event => measure('full', event.nativeEvent.layout.width)}>{fullLabel}</Text>
      </View>
      {ready && fits && !settled ? <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Animated.View style={[styles.clip, brandClip]}>
          <Animated.Text numberOfLines={1} style={[styles.text, { color, width: sizes.brand }, brandText]}>{translateUI("ui.2360c6072a08b4ce", undefined, "Gloceries ")}</Animated.Text>
        </Animated.View>
        <Animated.View style={[styles.clip, estimateWidth]}>
          <Animated.Text numberOfLines={1} style={[styles.text, { color, width: sizes.short }, shortOpacity]}>{shortLabel}</Animated.Text>
          <Animated.Text numberOfLines={1} style={[styles.text, styles.overlap, { color, width: sizes.full }, fullOpacity]}>{fullLabel}</Animated.Text>
        </Animated.View>
      </View> : <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.text, { color }]}>{settled || introPlayed || reducedMotion || !ready || !fits ? fullLabel : translateUI("ui.6412ec0e79f2ea03", {value1: shortLabel}, "Gloceries {value1}")}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  // Android shares this row with the profile controls: reserve badge space
  // and fit the full ETA into the remaining width instead of wrapping it.
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 4, width: '100%' },
  estimate: { flexShrink: 0, maxWidth: '100%' },
  androidHeading: { flexWrap: 'nowrap' },
  androidEstimate: { flexShrink: 1, minWidth: 0 },
  extraStatus: { alignSelf: 'flex-start', marginTop: 4 },
  container: { width: '100%', minHeight: 28 },
  text: { fontFamily: APP_FONT.extrabold, fontSize: 22, lineHeight: 28, includeFontPadding: false },
  measurements: { position: 'absolute', opacity: 0, width: 1000, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center' },
  clip: { overflow: 'hidden', flexShrink: 0 },
  overlap: { position: 'absolute', left: 0, top: 0 },
});
