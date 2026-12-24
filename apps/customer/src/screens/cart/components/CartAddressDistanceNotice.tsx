import { StyleSheet, View } from 'react-native';
import { useEffect, useState } from 'react';
import type { ApiAddress } from '../../../api/addresses';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { reliableAddressDistanceKm } from '../../location/selection/savedAddressDistance';
import { useAddressDistanceFix } from '../../location/selection/useAddressDistanceFix';
import { getLiveDeviceFix } from '../../../location/deviceLocation';
import type { RawFix } from '../../../location/locationFilter';

// Compare the saved delivery pin with GPS, never with the selected delivery
// location. Nearby, unavailable and imprecise positions produce no warning.
export function CartAddressDistanceNotice({ address }: { address: ApiAddress | null }) {
  const fix = useAddressDistanceFix();
  const [sample, setSample] = useState<{ fix: RawFix | null; now: number }>(() => ({ fix: null, now: Date.now() }));
  useEffect(() => {
    const update = () => {
      const cached = getLiveDeviceFix();
      const current = cached && (!fix || cached.timestamp >= fix.timestamp) ? cached : fix;
      setSample({ fix: current, now: Date.now() });
    };
    update();
    const timer = setInterval(update, 5000);
    return () => clearInterval(timer);
  }, [fix]);
  // Stationary blue-dot coordinates intentionally do not re-render on every
  // GPS tick. Read the native cache too, so a fresh stationary fix stays valid,
  // while a stopped GPS feed expires instead of leaving a false live warning.
  const km = address ? reliableAddressDistanceKm(address, sample.fix, sample.now) : undefined;
  if (km === undefined) return null;
  return <View testID="cart-address-distance" style={styles.notice}>
    <Text style={styles.text}>{translateUI('cart.address.distanceWarning', { value1: Number(km.toFixed(1)) },
      'Your address is {value1} km away from your location')}</Text>
    <View pointerEvents="none" style={styles.pointer} />
  </View>;
}
const styles = StyleSheet.create({
  notice: { zIndex: 1, backgroundColor: '#FDE9D9', minHeight: 40, paddingHorizontal: 12, paddingVertical: 11, justifyContent: 'center' },
  text: { fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 18, color: '#E96321', textAlign: 'center' },
  pointer: { position: 'absolute', bottom: -9, left: 20, width: 0, height: 0, borderLeftWidth: 12, borderRightWidth: 12, borderTopWidth: 10, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#FDE9D9' },
});
