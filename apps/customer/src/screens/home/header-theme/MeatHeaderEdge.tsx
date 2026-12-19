import { StyleSheet, View } from 'react-native';
import { PixelEdge } from '../components/PixelEdge';
import { HOME_TAB_PALETTES } from './homeHeaderPalette';

// The white backing cuts into the header's red, followed by a few detached
// red pixels. It occupies normal layout space so products cannot overlap it.
export function MeatHeaderEdge() {
  return <View testID="meat-header-edge" pointerEvents="none" accessible={false} style={styles.edge}>
    <PixelEdge color={HOME_TAB_PALETTES.meat.bottom} height={10} />
  </View>;
}
const styles = StyleSheet.create({ edge: { backgroundColor: '#FFFFFF', width: '100%' } });
