import { StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

// Decoration only, drawn in our own shapes: gold strokes and sparkles, and two
// faint leaves, on the flat header colour.
// The viewBox is a 360 dp wide phone; wider screens scale it up and crop.
const SPARKLE = 'M0-6C.7-1.8 1.8-.7 6 0 1.8.7.7 1.8 0 6-.7 1.8-1.8.7-6 0-1.8-.7-.7-1.8 0-6Z';
const LEAF = 'M0 0C14-20 40-22 52-12 44 8 18 16 0 0Z';
const VEIN = 'M3 0C18-6 32-9 45-10';
const GOLD = '#FFE14D';

export function WelcomeTexture({ bottom }: { bottom: number }) {
  return <View pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={[styles.fill, { bottom }]}>
    <Svg width="100%" height="100%" viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice">
      <G stroke={GOLD} strokeLinecap="round">
        <Path d="M30 33l4 11M330 33l-4 11" strokeWidth="2.6" />
        <Path d="M8 58l6 3M346 61l-6 3" strokeWidth="2" />
      </G>
      <G transform="translate(62 20)"><Path d={SPARKLE} fill={GOLD} fillOpacity="0.85" /></G>
      <G transform="translate(296 16) scale(0.7)"><Path d={SPARKLE} fill="#FFFFFF" fillOpacity="0.75" /></G>
      <G transform="translate(316 72) scale(0.45)"><Path d={SPARKLE} fill={GOLD} fillOpacity="0.8" /></G>
      <G transform="translate(-22 112) rotate(-20) scale(0.85)">
        <Path d={LEAF} fill="#B7E55A" fillOpacity="0.55" /><Path d={VEIN} stroke="#FFFFFF" strokeOpacity="0.45" fill="none" />
      </G>
      <G transform="translate(376 10) rotate(148) scale(0.85)">
        <Path d={LEAF} fill="#B7E55A" fillOpacity="0.55" /><Path d={VEIN} stroke="#FFFFFF" strokeOpacity="0.45" fill="none" />
      </G>
    </Svg>
  </View>;
}

const styles = StyleSheet.create({ fill: { position: 'absolute', top: 0, left: 0, right: 0 } });
