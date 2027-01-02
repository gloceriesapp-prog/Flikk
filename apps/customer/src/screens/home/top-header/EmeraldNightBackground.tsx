import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { ShootingStar } from '../header-sky/ShootingStar';
import { EMERALD_NIGHT_GRADIENT, EMERALD_NIGHT_LOCATIONS } from '../header-theme/homeHeaderPalette';

const PARTICLES = [
  [0.05,0.14,0.5,0.25],[0.13,0.49,0.7,0.3],[0.2,0.09,0.5,0.2],[0.24,0.69,0.55,0.18],
  [0.31,0.3,0.7,0.35],[0.37,0.57,0.4,0.22],[0.44,0.13,0.6,0.28],[0.49,0.77,0.45,0.16],
  [0.56,0.4,0.65,0.3],[0.62,0.05,0.4,0.25],[0.68,0.66,0.55,0.2],[0.74,0.24,0.7,0.32],
  [0.81,0.48,0.4,0.22],[0.87,0.09,0.6,0.3],[0.92,0.72,0.45,0.16],[0.97,0.34,0.55,0.24],
] as const;

// One UI-thread flight with irregular quiet gaps. No React work per frame;
// The compact header retains the sky. Stop motion when backgrounded or when
// reduced-motion is enabled; leaving All unmounts this decorative layer.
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
    <LinearGradient testID="emerald-night-gradient" colors={EMERALD_NIGHT_GRADIENT} locations={EMERALD_NIGHT_LOCATIONS} start={{x:0.5,y:0}} end={{x:0.5,y:1}} style={StyleSheet.absoluteFill}/>
    <View testID="emerald-night-sky" style={[styles.sky, { height: height * 0.45 }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="ambient"><Stop stopColor="#DDEEE5" stopOpacity="0.07"/><Stop offset="1" stopColor="#DDEEE5" stopOpacity="0"/></RadialGradient>
          <RadialGradient id="distant-glow"><Stop stopColor="#FFFFFF" stopOpacity="0.4"/><Stop offset="0.2" stopColor="#DDEEE5" stopOpacity="0.15"/><Stop offset="1" stopColor="#DDEEE5" stopOpacity="0"/></RadialGradient>
        </Defs>
        <Ellipse cx="80%" cy="18%" rx="48%" ry="70%" fill="url(#ambient)"/>
        {PARTICLES.map(([x,y,r,opacity],i)=><Circle key={i} cx={`${x*100}%`} cy={`${y*100}%`} r={r} fill="#DDEEE5" opacity={opacity}/>)}
        {[[0.19,0.26],[0.61,0.16],[0.85,0.56]].map(([x,y],i)=><Circle key={`glow-${i}`} cx={`${x*100}%`} cy={`${y*100}%`} r={4+i} fill="url(#distant-glow)"/>)}
      </Svg>
      {!reduced && <ShootingStar key={`${width}:${height}`} width={width} height={height * 0.45} moving={active}/>}
    </View>
  </View>;
}
const styles = StyleSheet.create({ sky: { overflow:'hidden', position:'absolute', top:0, left:0, right:0 } });
