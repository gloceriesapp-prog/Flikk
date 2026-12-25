import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { formatLocationCardCopy } from './formatLocationCardCopy';
import { AddressCardPin } from './AddressCardPin';

export type PinCoverage = 'checking' | 'available' | 'unavailable' | 'error';
interface Props {
  coverage: PinCoverage;
  title: string;
  address: string;
  city?: string;
  resolving?: boolean;
  panning?: boolean;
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
export function MapDeliveryPanel({
  coverage,
  title,
  address,
  city,
  resolving = false,
  panning = false,
  distance,
  disabled,
  busy,
  addressFailed,
  selectionKind,
  onConfirm,
  onSearch,
  onRetry,
  onSkip,
  checkingSavedAddresses = false,
}: Props) {
  const outside = coverage === 'unavailable';
  const failed = addressFailed || coverage === 'error';
  const showFarStrip = !panning && !resolving && !!distance && !outside && !failed;
  const formatted = !outside && !failed && !resolving && address
    ? formatLocationCardCopy({ title, address, city })
    : null;
  const heading = outside
    ? 'Sorry, we’re not here yet'
    : failed
      ? 'Could not check this location'
      : formatted?.title || title || (selectionKind === 'pickup' ? 'Select your pickup location' : selectionKind === 'drop' ? 'Select your drop-off location' : 'Select your delivery location');
  const detail = outside
    ? 'Try searching for a different location'
    : failed
      ? 'Please retry or search for a different location'
      : formatted?.subtitle || address || 'Move the pin or search for your building, area';
  const action = outside
    ? 'Search for your location'
    : failed
      ? 'Retry location check'
      : coverage === 'checking'
        ? (selectionKind ? 'Finding location…' : 'Checking delivery availability…')
        : checkingSavedAddresses
          ? 'Checking saved addresses…'
          : selectionKind
            ? (selectionKind === 'pickup' ? 'Confirm pickup location' : 'Confirm drop-off location')
            : 'Continue';

  // Match Noon's drag state: compact floating card with pin + skeleton bars
  // while the user is actively moving the map.
  if (panning) {
    return (
      <View testID="map-card-dragging" style={[styles.panel, styles.panelDragging]}>
        <View style={styles.dragRow}>
          <View style={styles.pin}><AddressCardPin /></View>
          <View style={styles.skeletonStack}>
            <View style={[styles.skeletonBar, styles.skeletonTitle]} />
            <View style={[styles.skeletonBar, styles.skeletonSubtitle]} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <View testID="map-address-details" style={showFarStrip ? styles.farShell : styles.addressShell}>
        <View style={showFarStrip ? styles.farInnerCard : styles.addressRow}>
          <View style={styles.pin}><AddressCardPin outside={outside} /></View>
          {resolving && !outside && !failed ? (
            <View style={styles.skeletonStack}>
              <View style={[styles.skeletonBar, styles.skeletonTitle]} />
              <View style={[styles.skeletonBar, styles.skeletonSubtitle]} />
            </View>
          ) : (
            <View style={styles.copy}>
              <Text style={styles.title} numberOfLines={1}>{translateCopy(heading)}</Text>
              <Text style={styles.subtitle} numberOfLines={2} ellipsizeMode="tail">{translateCopy(detail)}</Text>
            </View>
          )}
        </View>
        {showFarStrip && (
          <Text testID="map-distance-strip" style={styles.warning}>
            {translateCopy(`Pin is ${distance} away from your current location`)}
          </Text>
        )}
      </View>
      <Pressable
        testID="map-confirm-action"
        accessibilityRole="button"
        accessibilityLabel={translateCopy(action)}
        accessibilityState={{ disabled: busy || (!outside && !failed && disabled), busy }}
        disabled={busy || (!outside && !failed && disabled)}
        onPress={outside ? onSearch : failed ? onRetry : onConfirm}
        style={[styles.button, (busy || (!outside && !failed && disabled)) && styles.disabled]}
      >
        {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.buttonText}>{translateCopy(action)}</Text>}
      </Pressable>
      {onSkip && (
        <Pressable
          testID="map-skip-action"
          accessibilityRole="button"
          accessibilityLabel={translateCopy('Skip')}
          hitSlop={8}
          onPress={onSkip}
          style={styles.skipButton}
        >
          <Text style={styles.skipText}>{translateCopy('Skip')}</Text>
        </Pressable>
      )}
    </View>
  );
}
// Avoid overflow:'hidden' on rounded filled containers: Android Fabric (RN 0.86)
// can clip or paint rounded backgrounds over child Text/Svg layers.
const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 10,
    elevation: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  panelDragging: {
    borderRadius: 24,
    paddingVertical: 14,
  },
  dragRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 12,
  },
  addressShell: {
    backgroundColor: '#F4F5F7',
    borderRadius: 18,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
    minHeight: 72,
  },
  farShell: {
    backgroundColor: '#FFF1DF',
    borderRadius: 20,
    padding: 0,
  },
  farInnerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 12,
    minHeight: 72,
    margin: 2,
  },
  pin: { width: 38, height: 36, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, minWidth: 0 },
  skeletonStack: { flex: 1, minWidth: 0, gap: 10, paddingVertical: 4 },
  skeletonBar: {
    borderRadius: 10,
    backgroundColor: '#F1F2F6',
  },
  skeletonTitle: {
    height: 18,
    width: '68%',
  },
  skeletonSubtitle: {
    height: 14,
    width: '92%',
  },
  title: { fontFamily: APP_FONT.semibold, fontSize: 17, lineHeight: 22, color: '#111111' },
  subtitle: { fontFamily: APP_FONT.regular, fontSize: 13.5, lineHeight: 19, color: '#5E667A', marginTop: 2 },
  warning: {
    fontFamily: APP_FONT.semibold,
    fontSize: 13.5,
    lineHeight: 18,
    color: '#B85A17',
    textAlign: 'center',
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  button: {
    minHeight: 54,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: '#252630',
  },
  disabled: { opacity: 0.45 },
  buttonText: { fontFamily: APP_FONT.semibold, fontSize: 17, lineHeight: 22, textAlign: 'center', color: '#FFFFFF' },
  skipButton: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#111111', borderStyle: 'dotted' },
  skipText: { fontFamily: APP_FONT.medium, fontSize: 15, lineHeight: 19, color: '#111111' },
});
