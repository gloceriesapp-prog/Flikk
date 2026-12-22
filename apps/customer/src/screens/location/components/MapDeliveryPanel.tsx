import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { DeliveryPinArtwork } from './LiveLocationPin';

export type PinCoverage = 'checking' | 'available' | 'unavailable' | 'error';
interface Props {
  coverage: PinCoverage;
  title: string;
  address: string;
  distance?: string;
  disabled: boolean;
  busy: boolean;
  addressFailed: boolean;
  addressBook: boolean;
  onConfirm: () => void;
  onSearch: () => void;
  onRetry: () => void;
}
export function MapDeliveryPanel({coverage,title,address,distance,disabled,busy,addressFailed,addressBook,onConfirm,onSearch,onRetry}: Props) {
  const outside = coverage === 'unavailable';
  const failed = addressFailed || coverage === 'error';
  const heading = outside ? 'Sorry, we’re not here yet' : failed ? 'Could not check this location' : title || 'Select your delivery location';
  const detail = outside ? 'Try searching for a different location' : failed ? 'Please retry or search for a different location' : address || 'Move the pin or search for your building, area';
  const action = outside ? 'Search for your location' : failed ? 'Retry location check' : coverage === 'checking' ? 'Checking delivery availability…' : addressBook ? 'Add address details' : 'Confirm location';
  return <View style={styles.panel}>
    <View style={[styles.addressGroup, !!distance && !outside && styles.far]}>
      <View style={styles.addressRow}>
        <View style={styles.pin}><DeliveryPinArtwork size={38} /></View>
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={2}>{translateCopy(heading)}</Text>
          <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="tail">{translateCopy(detail)}</Text>
        </View>
      </View>
      {!!distance && !outside && <Text style={styles.warning}>{translateCopy(`Pin is ${distance} away from your current location`)}</Text>}
    </View>
    <Pressable testID="map-confirm-action" accessibilityRole="button" accessibilityLabel={translateCopy(action)}
      accessibilityState={{disabled: busy || (!outside && !failed && disabled), busy}}
      disabled={busy || (!outside && !failed && disabled)} onPress={outside ? onSearch : failed ? onRetry : onConfirm}
      style={[styles.button, (busy || (!outside && !failed && disabled)) && styles.disabled]}>
      {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>{translateCopy(action)}</Text>}
    </Pressable>
  </View>;
}
const styles = StyleSheet.create({
  panel: { backgroundColor: '#F8F8FB', borderRadius: 28, padding: 12, gap: 12 },
  addressGroup: { borderRadius: 20, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  far: { backgroundColor: '#FFF0DC', borderWidth: 1, borderColor: '#FFE4BD' },
  addressRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 14, gap: 12, backgroundColor: '#FFFFFF', borderRadius: 20, minHeight: 84 },
  pin: { width: 28, height: 38, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  copy: { flex: 1, minWidth: 0 },
  title: { fontFamily: APP_FONT.semibold, fontSize: 18, lineHeight: 23, color: '#171C2E' },
  subtitle: { fontFamily: APP_FONT.regular, fontSize: 14, lineHeight: 20, color: '#626B80', marginTop: 3 },
  warning: { fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 19, color: '#B84416', textAlign: 'center', padding: 10 },
  button: { minHeight: 54, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 12, backgroundColor: '#155DFC' },
  disabled: { opacity: 0.5 },
  buttonText: { fontFamily: APP_FONT.semibold, fontSize: 18, lineHeight: 23, textAlign: 'center', color: '#FFFFFF' },
});
