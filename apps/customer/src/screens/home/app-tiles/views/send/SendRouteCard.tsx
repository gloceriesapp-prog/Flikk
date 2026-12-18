import { Pressable, StyleSheet, View } from 'react-native';
import { ArrowUpDownIcon, CenterFocusIcon, Location01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../../components/AppIcon';
import { LocalizedText as Text } from '../../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../../features/language/translate';
import { useLocationStore } from '../../../../../store/useLocationStore';
import { displayAddressLabel } from '../../../../../location/geocoding';
import { SEND, SEND_INSET } from './sendTheme';

// Pickup -> drop card. Pickup shows the customer's saved delivery address;
// the drop row is the main action (booking is wired later, so it does
// nothing yet beyond showing the layout).
export function SendRouteCard() {
  const location = useLocationStore(state => state.location);
  const pickup = (location?.addressLabel && displayAddressLabel(location.addressLabel)) || location?.city || translateCopy('Choose a pickup address');
  return <View style={styles.card}>
    <View style={styles.pickup}>
      <View style={styles.iconBox}><AppIcon icon={CenterFocusIcon} size={18} color={SEND.ink} strokeWidth={2} /></View>
      <View style={styles.pickupCopy}>
        <Text style={styles.label}>{translateCopy('Pickup from')}</Text>
        <Text numberOfLines={1} style={styles.address}>{pickup}</Text>
      </View>
    </View>
    <View style={styles.connector} />
    <View style={styles.swap}><AppIcon icon={ArrowUpDownIcon} size={16} color={SEND.inkSoft} strokeWidth={2} /></View>
    <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Where is your drop?')} style={({ pressed }) => [styles.drop, pressed && { opacity: 0.85 }]}>
      <View style={[styles.iconBox, styles.dropIcon]}><AppIcon icon={Location01Icon} size={18} color={SEND.ink} strokeWidth={2.2} /></View>
      <Text style={styles.dropText}>{translateCopy('Where is your drop?')}</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  card: { marginHorizontal: SEND_INSET, marginTop: 4, backgroundColor: SEND.card, borderRadius: 22, borderCurve: 'continuous', padding: 12, gap: 10,
    borderWidth: 1, borderColor: SEND.line, shadowColor: '#7A5A00', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  pickup: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, borderWidth: 1, borderColor: SEND.line, backgroundColor: '#FFFDF4' },
  pickupCopy: { flex: 1, gap: 2 },
  iconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: SEND.cream, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: SEND.font.bold, fontSize: 15, color: SEND.ink },
  address: { fontFamily: SEND.font.medium, fontSize: 13, color: SEND.inkSoft },
  connector: { position: 'absolute', left: 39, top: 62, height: 22, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: SEND.yellowDeep },
  swap: { position: 'absolute', right: 22, top: 58, width: 32, height: 32, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: SEND.line, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  drop: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: SEND.yellow, borderWidth: 2, borderColor: SEND.ink },
  dropIcon: { backgroundColor: '#FFFFFF' },
  dropText: { fontFamily: SEND.font.bold, fontSize: 16, color: SEND.ink },
});
