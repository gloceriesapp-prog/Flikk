// Native fill follows the tab bounds; fixed SVG flares never wait for layout.
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export const TAB_RADIUS = 14;
export const TAB_FLARE = 12;

export function SelectedTabShape({ flushLeft }: { flushLeft: boolean }) {
  return <View pointerEvents="none" testID="category-tab-curve" style={StyleSheet.absoluteFill}>
    <View style={[StyleSheet.absoluteFill, {
      backgroundColor: '#FFFFFF', borderTopLeftRadius: TAB_RADIUS, borderTopRightRadius: TAB_RADIUS,
    }]} />
    {!flushLeft && <Svg width={TAB_FLARE} height={TAB_FLARE}
      style={{ position: 'absolute', left: -TAB_FLARE, bottom: 0 }}>
      <Path d="M0 12 A12 12 0 0 0 12 0 L12 12 Z" fill="#FFFFFF" />
    </Svg>}
    <Svg width={TAB_FLARE} height={TAB_FLARE}
      style={{ position: 'absolute', right: -TAB_FLARE, bottom: 0 }}>
      <Path d="M0 0 A12 12 0 0 0 12 12 L0 12 Z" fill="#FFFFFF" />
    </Svg>
  </View>;
}
