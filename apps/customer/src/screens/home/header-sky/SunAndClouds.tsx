import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { useLoop } from './useLoop';

// Each cloud is a few soft puffs; [left, top] are parts of the sky.
const CLOUDS = [[-0.08, 0.5, 1, 14000], [0.52, 0.28, 0.75, 18000], [0.3, 0.68, 1.15, 22000]] as const;
const PUFFS = [[45, 42, 45, 24], [80, 32, 42, 30], [118, 44, 50, 22], [78, 48, 72, 20]] as const;

function Cloud({ left, top, scale, ms, moving }: { left: number; top: number; scale: number; ms: number; moving: boolean }) {
  const time = useLoop(moving, ms, true);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: time.value * 36 }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left, top }, style]}>
      <Svg width={170 * scale} height={72 * scale} viewBox="0 0 170 72">
        <Defs>
          <RadialGradient id="puff"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.85" /><Stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0.45" /><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></RadialGradient>
        </Defs>
        {PUFFS.map(([cx, cy, rx, ry], i) => <Ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill="url(#puff)" />)}
      </Svg>
    </Animated.View>
  );
}

export function SunAndClouds({ width, height, moving }: { width: number; height: number; moving: boolean }) {
  const glow = useLoop(moving, 3200, true);
  const pulse = useAnimatedStyle(() => ({ opacity: 0.8 + glow.value * 0.2, transform: [{ scale: 1 + glow.value * 0.08 }] }));
  const size = width * 0.7;
  return (
    <View testID="sky-day" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Animated.View style={[{ position: 'absolute', left: width * 0.2 - size / 2, top: height * 0.18 - size / 2 }, pulse]}>
        <Svg width={size} height={size}>
          <Defs>
            <RadialGradient id="sun"><Stop offset="0" stopColor="#FFFDF0" stopOpacity="0.95" /><Stop offset="0.25" stopColor="#FFF9DC" stopOpacity="0.55" /><Stop offset="1" stopColor="#FFF9DC" stopOpacity="0" /></RadialGradient>
          </Defs>
          <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#sun)" />
        </Svg>
      </Animated.View>
      {CLOUDS.map(([x, y, scale, ms], i) => <Cloud key={i} left={x * width} top={y * height} scale={scale} ms={ms} moving={moving} />)}
    </View>
  );
}
