import { actionColors } from '../../../theme/tokens';
import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI , useLanguageRender} from "../../../features/language/translate";
/** @jsxImportSource react */
import { memo, useLayoutEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { APP_FONT } from '../../../theme/fonts';
import { tapHaptic } from '../../../utils/haptics';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { CART_CONTROL_DURATION } from './image-area/notchedCardGeometry';

interface Props {
  name: string;
  quantity: number;
  chooseOptions: boolean;
  compact: boolean;
  disabled?: boolean;
  iconOnly?: boolean;
  outlined?: boolean;
  /** Corner radius of the square icon-only box (defaults to ADD_BOX_RADII). */
  iconRadius?: number;
  iconColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  addWidth?: number;
  pillWidth?: number;
  animatedWidth?: SharedValue<number>;
  // "2 options": shown in a tinted strip under ADD when there is a choice.
  optionsLabel?: string;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
}

// Filled Add button and matching quantity stepper. Disabled items retain
// their muted, non-interactive control. Rounded evenly on all
// four corners. The card animates the
// width between the two (shared value) so the box grows in place.
const BRAND = actionColors.fill;
// Same height for every card (with or without "N options"), so rows line up
// and the button's top always meets the divider under the photo.
const OPTIONS_STRIP = 14;
export const ADD_HEIGHT = 38;
export const COMPACT_ADD_HEIGHT = 34;
// One radius for the outline, its fill and the options strip (clipped), so
// every corner reads as the same clean curve.
export const ADD_BOX_RADII = { borderRadius: 12, overflow: 'hidden' } as const;

export const ProductCardCartControl = memo(function ProductCardCartControl({ name, quantity, chooseOptions, compact, iconOnly = false, outlined = false, iconRadius, iconColor, accentColor = BRAND, surfaceColor = '#FFFFFF', disabled = false, addWidth: suppliedAddWidth, pillWidth: suppliedPillWidth, animatedWidth: sharedWidth, optionsLabel, onAdd, onIncrement, onDecrement }: Props) {
  useLanguageRender();
  const expanded = !disabled && quantity > 0 && !chooseOptions;
  const strip = !disabled && !expanded && optionsLabel ? OPTIONS_STRIP : 0;
  const height = iconOnly ? suppliedAddWidth ?? 34 : compact ? COMPACT_ADD_HEIGHT : ADD_HEIGHT;
  const addWidth = suppliedAddWidth ?? (compact ? 56 : 64);
  const pillWidth = suppliedPillWidth ?? (compact ? 88 : 96);
  const localWidth = useSharedValue(expanded ? pillWidth : addWidth);
  const animatedWidth = sharedWidth ?? localWidth;
  const pressScale = useSharedValue(1);
  const onPressIn = () => pressScale.set(withTiming(0.95, { duration: 80, reduceMotion: ReduceMotion.System }));
  const onPressOut = () => pressScale.set(withTiming(1, { duration: 120, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  useLayoutEffect(() => {
    if (!sharedWidth) localWidth.value = withTiming(expanded ? pillWidth : addWidth, { duration: CART_CONTROL_DURATION, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [expanded, addWidth, pillWidth, localWidth, sharedWidth]);
  const animatedStyle = useAnimatedStyle(() => ({ width: animatedWidth.value, transform: [{ scale: pressScale.value }] }));
  // 44 pt touch target around the shorter box.
  const hitSlop = { top: Math.max(0, (44 - height) / 2), bottom: Math.max(0, (44 - height) / 2), left: 4, right: 4 };

  return <Animated.View style={[{ height }, styles.lift, { backgroundColor: surfaceColor }, ADD_BOX_RADII, iconRadius != null && { borderRadius: iconRadius }, animatedStyle]}>
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: disabled ? '#F1F2F4' : (iconOnly || outlined) && !expanded ? surfaceColor : accentColor }]} />
    {expanded ? <View style={[styles.row, { paddingHorizontal: 3 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.2fc7ef3c221af709", {value1: name}, "Decrease quantity of {value1}")}
        onPress={event => { event.stopPropagation(); tapHaptic(); onDecrement(); }} hitSlop={hitSlop}
        style={styles.step} onPressIn={onPressIn} onPressOut={onPressOut}>
        <QuantityGlyph minus size={15} />
      </Pressable>
      <Text accessibilityLiveRegion="polite" style={styles.quantity}>{quantity}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.d6f5c9781a8d4d07", {value1: name}, "Increase quantity of {value1}")}
        onPress={event => { event.stopPropagation(); tapHaptic(); onIncrement(); }} hitSlop={hitSlop}
        style={styles.step} onPressIn={onPressIn} onPressOut={onPressOut}>
        <QuantityGlyph size={15} />
      </Pressable>
    </View> : <Pressable disabled={disabled} accessibilityState={{ disabled }} accessibilityRole="button" accessibilityLabel={translateUI("ui.909a6fd7305d3d1f", {value1: name}, "Add {value1} to cart")}
      onPress={event => { event.stopPropagation(); if (!disabled) { tapHaptic(); onAdd(); } }} style={styles.add} hitSlop={hitSlop}
      onPressIn={disabled ? undefined : onPressIn} onPressOut={disabled ? undefined : onPressOut}>
      <View style={styles.addMain}>{iconOnly ? <QuantityGlyph size={19} color={disabled ? '#9297A0' : iconColor ?? accentColor} /> : <Text style={[styles.addLabel, outlined && { color: accentColor }, disabled && styles.disabledLabel]} numberOfLines={1}>{translateUI('ui.product_card_add', undefined, 'ADD')}</Text>}</View>
      {strip > 0 && <View style={[styles.optionsStrip, { height: strip }]}>
        <Text style={styles.optionsLabel} numberOfLines={1}>{optionsLabel}</Text>
      </View>}
    </Pressable>}
    {!expanded && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.outline, { borderColor: disabled ? '#D9DBE0' : accentColor }, iconRadius != null && { borderRadius: iconRadius }]} />}
  </Animated.View>;
});

const styles = StyleSheet.create({
  lift: { backgroundColor: '#FFFFFF' },
  row: { height: '100%', flexDirection: 'row', alignItems: 'center' },
  step: { height: '100%', flex: 1, alignItems: 'center', justifyContent: 'center' },
  add: { height: '100%', width: '100%' },
  addMain: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  optionsStrip: { alignItems: 'center', justifyContent: 'center', backgroundColor: actionColors.soft },
  optionsLabel: { fontSize: 10, fontFamily: APP_FONT.semibold, color: actionColors.deep, includeFontPadding: false, lineHeight: 13 },
  // Drawn last so the outline sits over the options strip at every corner.
  outline: { borderRadius: 12, borderWidth: 1, borderColor: '#D9DBE0' },
  disabledLabel: { color: '#9297A0' },
  addLabel: { fontSize: 14.5, letterSpacing: 0.5, fontFamily: APP_FONT.bold, color: '#FFFFFF', includeFontPadding: false, textAlignVertical: 'center', lineHeight: 18 },
  quantity: { minWidth: 16, textAlign: 'center', fontSize: 13, fontFamily: APP_FONT.semibold, color: '#FFFFFF', includeFontPadding: false, textAlignVertical: 'center', lineHeight: 18 },
});

// Geometry, rather than a font or platform SVG renderer, keeps the glyphs
// identical on Android and iOS. The containing control owns the 44px target.
function QuantityGlyph({ minus = false, size, color = '#FFFFFF' }: { minus?: boolean; size: number; color?: string }) {
  useLanguageRender();
  return <View pointerEvents="none" accessible={false} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ position: 'absolute', width: size, height: 1.8, borderRadius: 1, backgroundColor: color }} />
    {!minus && <View style={{ position: 'absolute', width: 1.8, height: size, borderRadius: 1, backgroundColor: color }} />}
  </View>;
}
