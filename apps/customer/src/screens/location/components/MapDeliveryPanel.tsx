import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { AddressCardPin } from './AddressCardPin';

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
  selectionKind?: 'pickup' | 'drop';
  onConfirm: () => void;
  onSearch: () => void;
  onRetry: () => void;
  onSkip?: () => void;
  checkingSavedAddresses?: boolean;
}
export function MapDeliveryPanel({coverage,title,address,distance,disabled,busy,addressFailed,selectionKind,onConfirm,onSearch,onRetry,onSkip,checkingSavedAddresses=false}: Props) {
  const outside = coverage === 'unavailable';
  const failed = addressFailed || coverage === 'error';
  const heading = outside ? 'Sorry, we’re not here yet' : failed ? 'Could not check this location' : title || (selectionKind === 'pickup' ? 'Select your pickup location' : selectionKind === 'drop' ? 'Select your drop-off location' : 'Select your delivery location');
  const detail = outside ? 'Try searching for a different location' : failed ? 'Please retry or search for a different location' : address || 'Move the pin or search for your building, area';
  const action = outside ? 'Search for your location' : failed ? 'Retry location check' : coverage === 'checking' ? (selectionKind ? 'Finding location…' : 'Checking delivery availability…') : checkingSavedAddresses ? 'Checking saved addresses…' : selectionKind ? (selectionKind === 'pickup' ? 'Confirm pickup location' : 'Confirm drop-off location') : 'Continue';
  return <View collapsable={false} style={styles.panel}>
    <View collapsable={false} testID="map-address-details" style={[styles.addressGroup, !!distance && !outside && styles.far]}>
      <View collapsable={false} style={styles.addressRow}>
        <View style={styles.pin}><AddressCardPin /></View>
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={2}>{translateCopy(heading)}</Text>
          <Text style={styles.subtitle} numberOfLines={3} ellipsizeMode="tail">{translateCopy(detail)}</Text>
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
    {onSkip && (
      <Pressable testID="map-skip-action" accessibilityRole="button" accessibilityLabel={translateCopy('Skip')}
        hitSlop={8} onPress={onSkip} style={styles.skipButton}>
        <Text style={styles.skipText}>{translateCopy('Skip')}</Text>
      </Pressable>
    )}
  </View>;
}
const styles = StyleSheet.create({
  panel: { backgroundColor: '#FFFFFF', borderRadius: 0, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 12 },
  addressGroup: { backgroundColor: '#FFFFFF' },
  far: { backgroundColor: '#FFF0DC', borderWidth: 1, borderColor: '#FFE4BD' },
  addressRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 14, gap: 12, backgroundColor: '#FFFFFF', borderRadius: 0, minHeight: 84 },
  pin: { width: 38, height: 38, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  title: { fontFamily: APP_FONT.semibold, fontSize: 18, lineHeight: 23, color: '#171C2E' },
  subtitle: { fontFamily: APP_FONT.regular, fontSize: 14, lineHeight: 20, color: '#626B80', marginTop: 3 },
  warning: { fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 19, color: '#B84416', textAlign: 'center', padding: 10 },
  button: { minHeight: 54, borderRadius: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 12, backgroundColor: '#155DFC' },
  disabled: { opacity: 0.5 },
  buttonText: { fontFamily: APP_FONT.semibold, fontSize: 18, lineHeight: 23, textAlign: 'center', color: '#FFFFFF' },
  skipButton: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 12 },
  skipText: { fontFamily: APP_FONT.medium, fontSize: 14, lineHeight: 18, color: '#626B80', textDecorationLine: 'underline' },
});
