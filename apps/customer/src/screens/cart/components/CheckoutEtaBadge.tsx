import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import type { DeliveryWindow } from '../../../utils/deliveryWindow';

/** Vector artwork stays sharp on both platforms; the number is the real cart ETA. */
export function CheckoutEtaBadge({ window }: { window: Pick<DeliveryWindow, 'min' | 'max'> }) {
  const value = window.min === window.max ? String(window.min) : `${window.min}–${window.max}`;
  return <View testID="checkout-eta-badge" style={styles.badge} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Svg width={76} height={78} viewBox="0 0 92 94" accessible={false}>
      <Rect x={3} y={3} width={86} height={66} rx={12} fill="#D42C29" stroke="#303A36" strokeWidth={4.5} />
      <Path d="M5 35H87" stroke="#ED5C50" strokeWidth={2} />
      <Path d="M4 41Q16 43 11 55L4 59M88 16Q76 20 81 31L88 35" stroke="#303A36" strokeWidth={4.5} fill="none" />
      <Rect x={3} y={75} width={86} height={17} rx={3} fill="#D42C29" stroke="#303A36" strokeWidth={2.5} />
    </Svg>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.number, window.min !== window.max && { fontSize: 28 }]}>{value}</Text>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.unit}>{translateCopy('Minutes').toUpperCase()}</Text>
  </View>;
}
const styles = StyleSheet.create({
  badge: { width: 76, height: 78 },
  number: { position: 'absolute', top: 6, left: 7, right: 7, height: 48, lineHeight: 48, textAlign: 'center', fontSize: 42, color: '#FFFFFF', fontWeight: '900', fontStyle: 'italic', fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-black', includeFontPadding: false },
  unit: { position: 'absolute', top: 62, left: 6, right: 6, height: 14, lineHeight: 14, textAlign: 'center', fontSize: 12.5, color: '#FFFFFF', fontWeight: '900', fontStyle: 'italic', fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-black', includeFontPadding: false },
});
