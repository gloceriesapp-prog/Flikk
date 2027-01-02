import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { shade } from '../../../../../../packages/home-content/dealGrid.js';

const RAYS = 11;

// Faint sun rays from the top centre, behind the cards.
export function SunRays({ width, height }: { width: number; height: number }) {
  const reach = width + height;
  const point = (angle: number) => `${width / 2 + reach * Math.cos(angle)} ${reach * Math.sin(angle)}`;
  const step = Math.PI / RAYS;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={width} height={height}>
        {Array.from({ length: RAYS }, (_, i) => (
          <Path key={i} d={`M${width / 2} 0 L${point(i * step)} L${point((i + 0.45) * step)} Z`} fill="#FFFFFF" opacity={0.17} />
        ))}
      </Svg>
    </View>
  );
}

// The block ends in a shallow curve with a slightly deeper edge.
export function BlockCurve({ width, colour }: { width: number; colour: string }) {
  return (
    <Svg width={width} height={20} style={styles.curve}>
      <Path d={`M0 0 H${width} V4 Q${width / 2} 30 0 4 Z`} fill={colour} />
      <Path d={`M0 4 Q${width / 2} 30 ${width} 4`} stroke={shade(colour, -0.12)} strokeWidth={2} fill="none" />
    </Svg>
  );
}

const styles = StyleSheet.create({ curve: { backgroundColor: '#FFFFFF' } });
