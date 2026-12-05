import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI , useLanguageRender} from "../../../features/language/translate";
/** @jsxImportSource react */
import { memo, useLayoutEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GILROY } from '../../../theme/fonts';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { CART_CONTROL_DURATION } from './image-area/notchedCardGeometry';

interface Props {
  name: string;
  quantity: number;
  chooseOptions: boolean;
  compact: boolean;
  diameter?: number;
  pillWidth?: number;
  animatedWidth?: SharedValue<number>;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
}

// The image notch and blue control share one width animation.
export const ProductCardCartControl = memo(function ProductCardCartControl({ name, quantity, chooseOptions, compact, diameter: suppliedDiameter, pillWidth: suppliedPillWidth, animatedWidth: sharedWidth, onAdd, onIncrement, onDecrement }: Props) {
  useLanguageRender();
  const expanded = quantity > 0 && !chooseOptions;
  const diameter = suppliedDiameter ?? (compact ? 40 : 44);
  const pillWidth = suppliedPillWidth ?? (compact ? 88 : 96);
  const localWidth = useSharedValue(expanded ? pillWidth : diameter);
  const animatedWidth = sharedWidth ?? localWidth;
  const padding = Math.max(0, 44 - diameter);
  const pressScale = useSharedValue(1);
  const onPressIn = () => pressScale.set(withTiming(0.95, { duration: 80, reduceMotion: ReduceMotion.System }));
  const onPressOut = () => pressScale.set(withTiming(1, { duration: 120, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  useLayoutEffect(() => {
    if (!sharedWidth) localWidth.value = withTiming(expanded ? pillWidth : diameter, { duration: CART_CONTROL_DURATION, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [expanded, diameter, pillWidth, localWidth, sharedWidth]);
  const animatedStyle = useAnimatedStyle(() => ({ width: animatedWidth.value + padding, transform: [{ scale: pressScale.value }] }));

  return <Animated.View style={[{ height: Math.max(44, diameter) }, animatedStyle]}>
    <View pointerEvents="none" style={{ position: 'absolute', top: padding / 2, bottom: padding / 2, left: padding / 2, right: padding / 2, borderRadius: diameter / 2, backgroundColor: '#155DFC' }} />
    {expanded ? <View style={[styles.row, { paddingHorizontal: padding / 2 + 3 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.2fc7ef3c221af709", {value1: name}, "Decrease quantity of {value1}")}
        onPress={event => { event.stopPropagation(); onDecrement(); }}
        style={styles.step} onPressIn={onPressIn} onPressOut={onPressOut}>
        <QuantityGlyph minus size={Math.min(20, diameter * 0.4)} />
      </Pressable>
      <Text accessibilityLiveRegion="polite" style={styles.quantity}>{quantity}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.d6f5c9781a8d4d07", {value1: name}, "Increase quantity of {value1}")}
        onPress={event => { event.stopPropagation(); onIncrement(); }}
        style={styles.step} onPressIn={onPressIn} onPressOut={onPressOut}>
        <QuantityGlyph size={Math.min(20, diameter * 0.4)} />
      </Pressable>
    </View> : <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.909a6fd7305d3d1f", {value1: name}, "Add {value1} to cart")}
      onPress={event => { event.stopPropagation(); onAdd(); }} style={styles.add}
      onPressIn={onPressIn} onPressOut={onPressOut}>
      <QuantityGlyph size={20} />
    </Pressable>}
  </Animated.View>;
});

const styles = StyleSheet.create({
  row: { height: '100%', flexDirection: 'row', alignItems: 'center' },
  step: { height: '100%', flex: 1, alignItems: 'center', justifyContent: 'center' },
  add: { height: '100%', width: '100%', alignItems: 'center', justifyContent: 'center' },
  quantity: { minWidth: 16, textAlign: 'center', fontSize: 13, fontFamily: GILROY.semibold, color: '#FFFFFF', includeFontPadding: false, textAlignVertical: 'center', lineHeight: 18 },
});

// Geometry, rather than a font or platform SVG renderer, keeps the glyphs
// identical on Android and iOS. The containing control owns the 44px target.
function QuantityGlyph({ minus = false, size }: { minus?: boolean; size: number }) {
  useLanguageRender();
  return <View pointerEvents="none" accessible={false} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ position: 'absolute', width: size, height: 1.8, borderRadius: 1, backgroundColor: '#FFFFFF' }} />
    {!minus && <View style={{ position: 'absolute', width: 1.8, height: size, borderRadius: 1, backgroundColor: '#FFFFFF' }} />}
  </View>;
}
