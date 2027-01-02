import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient as SvgGradient, Path, RadialGradient, Stop } from 'react-native-svg';

// One UI-thread flight with irregular quiet gaps.
export function ShootingStar({ width, height, moving }: { width: number; height: number; moving: boolean }) {
  const time = useSharedValue(0);
  const flight = useSharedValue({ start: 1100, duration: 1150, x: width * 0.88, y: height * 0.08, length: width * 0.18, distance: width * 0.46 });
  const frame = useFrameCallback(info => {
    'worklet';
    time.value += Math.min(info.timeSincePreviousFrame ?? 0, 64);
    if (time.value > flight.value.start + flight.value.duration) {
      flight.value = {
        start: time.value + 3000 + Math.random() * 4000,
        duration: 800 + Math.random() * 500,
        x: width * (0.55 + Math.random() * 0.4), y: height * Math.random() * 0.18,
        length: width * (0.1 + Math.random() * 0.12), distance: width * (0.32 + Math.random() * 0.22),
      };
    }
  }, false);
  useEffect(() => { frame.setActive(moving); return () => frame.setActive(false); }, [frame, moving]);
  const style = useAnimatedStyle(() => {
    const f = flight.value;
    const p = Math.max(0, Math.min(1, (time.value - f.start) / f.duration));
    const visible = time.value >= f.start && p < 1;
    return { width: f.length, opacity: visible ? Math.min(p / 0.16, (1 - p) / 0.32, 1) * 0.72 : 0,
      transform: [{ translateX: f.x - p * f.distance }, { translateY: f.y + p * f.distance * 0.46 }, { rotate: '-25deg' }] };
  });
  return <Animated.View style={[styles.star, style]}>
    <Svg width="100%" height={14} viewBox="-7 -7 100 14" preserveAspectRatio="none">
      <Defs>
        <SvgGradient id="tail" x1="0" y1="0" x2="90" y2="0" gradientUnits="userSpaceOnUse"><Stop stopColor="#FFFFFF" stopOpacity="0.95"/><Stop offset="0.35" stopColor="#DDEEE5" stopOpacity="0.45"/><Stop offset="1" stopColor="#DDEEE5" stopOpacity="0"/></SvgGradient>
        <RadialGradient id="head"><Stop stopColor="#FFFFFF" stopOpacity="0.65"/><Stop offset="1" stopColor="#DDEEE5" stopOpacity="0"/></RadialGradient>
      </Defs>
      <Ellipse cx="0" cy="0" rx="7" ry="6" fill="url(#head)"/>
      <Path d="M0 -0.75 90 0 0 0.75Z" fill="url(#tail)"/>
      <Circle cx="0" cy="0" r="1.25" fill="#FFFFFF"/>
    </Svg>
  </Animated.View>;
}

const styles = StyleSheet.create({ star: { position: 'absolute', left: 0, top: 0, height: 14 } });
