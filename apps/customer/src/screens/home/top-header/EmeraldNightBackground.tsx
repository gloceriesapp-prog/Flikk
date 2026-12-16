import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient as SvgGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { ALL_HEADER_GRADIENT } from '../header-theme/homeHeaderPalette';

function ShootingStar({ index, width, height, moving }: { index: number; width: number; height: number; moving: boolean }) {
  const time = useSharedValue(0);
  const flight = useSharedValue({ start: index === 0 ? 900 : 4600, duration: 1500, x: width * (index ? 0.95 : 0.75), y: height * 0.04, length: 62, distance: width * 0.52 });
  const frame = useFrameCallback(info => {
    'worklet';
    time.value += Math.min(info.timeSincePreviousFrame ?? 0, 64);
    if (time.value > flight.value.start + flight.value.duration) {
      flight.value = {
        start: time.value + 3600 + Math.random() * 6500,
        duration: 1400 + Math.random() * 900,
        x: width * (0.55 + Math.random() * 0.4), y: height * Math.random() * 0.12,
        length: 45 + Math.random() * 40, distance: width * (0.32 + Math.random() * 0.26),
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
        <SvgGradient id="tail" x1="0" y1="0" x2="90" y2="0" gradientUnits="userSpaceOnUse"><Stop stopColor="#FFFFFF" stopOpacity="0.85"/><Stop offset="0.35" stopColor="#9ED1BA" stopOpacity="0.4"/><Stop offset="1" stopColor="#9ED1BA" stopOpacity="0"/></SvgGradient>
        <RadialGradient id="head"><Stop stopColor="#FFFFFF" stopOpacity="0.65"/><Stop offset="1" stopColor="#9ED1BA" stopOpacity="0"/></RadialGradient>
      </Defs>
      <Ellipse cx="0" cy="0" rx="7" ry="6" fill="url(#head)"/>
      <Rect x="0" y="-0.55" width="90" height="1.1" fill="url(#tail)"/>
      <Circle cx="0" cy="0" r="1.25" fill="#FFFFFF"/>
    </Svg>
  </Animated.View>;
}

// Decorative only: two UI-thread flights, no layout or React work per frame.
export function EmeraldNightBackground({ height }: { height: number }) {
  const { width } = useWindowDimensions();
  const [reduced, setReduced] = useState(true);
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduced(value); }).catch(() => {});
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    const state = AppState.addEventListener('change', value => setActive(value === 'active'));
    return () => { mounted = false; motion.remove(); state.remove(); };
  }, []);
  return <View testID="emerald-night-background" pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <LinearGradient colors={ALL_HEADER_GRADIENT} locations={[0, 0.48, 1]} start={{x:0.5,y:0}} end={{x:0.5,y:1}} style={StyleSheet.absoluteFill}/>
    <View style={[styles.sky, { height: height * 0.58 }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs><RadialGradient id="ambient"><Stop stopColor="#9ED1BA" stopOpacity="0.09"/><Stop offset="1" stopColor="#9ED1BA" stopOpacity="0"/></RadialGradient></Defs>
        <Ellipse cx="80%" cy="18%" rx="48%" ry="70%" fill="url(#ambient)"/>
        {[[0.14,0.21],[0.38,0.12],[0.64,0.34],[0.87,0.16],[0.49,0.53]].map(([x,y],i)=><Circle key={i} cx={`${x*100}%`} cy={`${y*100}%`} r={i%2?0.6:0.8} fill="#9ED1BA" opacity={0.18}/>)}
      </Svg>
      {!reduced && [0,1].map(index=><ShootingStar key={`${index}:${width}`} index={index} width={width} height={height * 0.58} moving={active}/>)}
    </View>
  </View>;
}
const styles = StyleSheet.create({ sky: { overflow:'hidden', position:'absolute', top:0, left:0, right:0 }, star: { position:'absolute', left:0, top:0, height:14 } });
