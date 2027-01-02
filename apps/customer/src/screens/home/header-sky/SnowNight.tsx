import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { ShootingStar } from './ShootingStar';
import { useLoop } from './useLoop';

// x, y (parts of the sky), radius, opacity.
const FAR = [[0.06, 0.08, 1.2, 0.5], [0.18, 0.62, 1, 0.4], [0.27, 0.3, 1.4, 0.5], [0.38, 0.84, 1, 0.35], [0.47, 0.12, 1.2, 0.5], [0.55, 0.5, 1, 0.45], [0.66, 0.74, 1.3, 0.4], [0.75, 0.22, 1, 0.5], [0.86, 0.58, 1.2, 0.45], [0.95, 0.9, 1, 0.35], [0.12, 0.94, 1.1, 0.35], [0.71, 0.03, 1.1, 0.5]] as const;
const NEAR = [[0.11, 0.36, 2.4, 0.7], [0.33, 0.06, 2, 0.6], [0.43, 0.68, 2.8, 0.55], [0.6, 0.27, 2.2, 0.7], [0.82, 0.8, 2.6, 0.55], [0.91, 0.15, 2, 0.65], [0.22, 0.79, 1.9, 0.6]] as const;

// A field drawn twice, one above the other, so falling by one height repeats with no jump.
function Fall({ dots, width, height, moving, ms }: { dots: typeof FAR | typeof NEAR; width: number; height: number; moving: boolean; ms: number }) {
  const time = useLoop(moving, ms);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: time.value * height }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: -height, width, height: height * 2 }, style]}>
      <Svg width={width} height={height * 2}>
        {[0, height].flatMap(offset => dots.map(([x, y, r, opacity], i) => (
          <Circle key={`${offset}-${i}`} cx={x * width} cy={offset + y * height} r={r} fill="#FFFFFF" opacity={opacity} />
        )))}
      </Svg>
    </Animated.View>
  );
}

export function SnowNight({ width, height, moving }: { width: number; height: number; moving: boolean }) {
  // The whole sky, so no cut line shows where the snow ends.
  const fall = height;
  return (
    <View testID="sky-night" style={[StyleSheet.absoluteFill, { height: fall, overflow: 'hidden' }]}>
      <Fall dots={FAR} width={width} height={fall} moving={moving} ms={16000} />
      <Fall dots={NEAR} width={width} height={fall} moving={moving} ms={9000} />
      {moving ? <ShootingStar key={`${width}:${height}`} width={width} height={fall} moving /> : null}
    </View>
  );
}
