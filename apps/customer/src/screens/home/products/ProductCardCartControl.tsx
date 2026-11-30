import { memo, useLayoutEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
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
    {expanded ? <View className="h-full flex-row items-center" style={{ paddingHorizontal: padding / 2 + 3 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Decrease quantity of ${name}`}
        onPress={event => { event.stopPropagation(); onDecrement(); }}
        className="h-full flex-1 items-center justify-center" onPressIn={onPressIn} onPressOut={onPressOut}>
        <QuantityGlyph minus size={Math.min(20, diameter * 0.4)} />
      </Pressable>
      <Text accessibilityLiveRegion="polite" style={{ includeFontPadding: false, textAlignVertical: 'center', lineHeight: 18 }} className="min-w-[16px] text-center text-[13px] font-semibold text-white">{quantity}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Increase quantity of ${name}`}
        onPress={event => { event.stopPropagation(); onIncrement(); }}
        className="h-full flex-1 items-center justify-center" onPressIn={onPressIn} onPressOut={onPressOut}>
        <QuantityGlyph size={Math.min(20, diameter * 0.4)} />
      </Pressable>
    </View> : <Pressable accessibilityRole="button" accessibilityLabel={`Add ${name} to cart`}
      onPress={event => { event.stopPropagation(); onAdd(); }} className="h-full w-full items-center justify-center"
      onPressIn={onPressIn} onPressOut={onPressOut}>
      <QuantityGlyph size={20} />
    </Pressable>}
  </Animated.View>;
});

// Geometry, rather than a font or platform SVG renderer, keeps the glyphs
// identical on Android and iOS. The containing control owns the 44px target.
function QuantityGlyph({ minus = false, size }: { minus?: boolean; size: number }) {
  return <View pointerEvents="none" accessible={false} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ position: 'absolute', width: size, height: 1.8, borderRadius: 1, backgroundColor: '#FFFFFF' }} />
    {!minus && <View style={{ position: 'absolute', width: 1.8, height: size, borderRadius: 1, backgroundColor: '#FFFFFF' }} />}
  </View>;
}
