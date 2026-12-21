import { useState } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { ArrowUpDownIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { IconlyTimer } from '../../../components/icons/iconly';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { useSendRouteStore, type SendEndpoint } from '../../../features/send-route/store';
import { approximateDistance } from '../../../features/send-route/details';
import { APP_FONT } from '../../../theme/fonts';
import { ui } from './SendScaffold';

// A planning estimate until Send quotes provide a rider-specific pickup ETA.
export const SEND_PICKUP_ESTIMATE_MINUTES = 12;

export function SendAddressSummary({ onEdit, onSwap }: { onEdit?: (field: SendEndpoint) => void; onSwap?: () => void }) {
  const pickup = useSendRouteStore(state => state.pickup);
  const drop = useSendRouteStore(state => state.drop);
  const details = useSendRouteStore(state => state.details);
  const [anchors, setAnchors] = useState([0, 0]);
  const measure = (index: number, event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.y + 12;
    setAnchors(previous => previous[index] === next ? previous : previous.map((value, i) => i === index ? next : value));
  };
  return <View style={styles.wrapper}>
    <View style={styles.card}>
      <View style={ui.spread}>
        <Text accessibilityRole="header" style={styles.heading}>{translateCopy('Address details')}{onEdit && <Text style={{ color: '#F81947' }}> *</Text>}</Text>
        {onSwap && <Pressable accessibilityRole="button" accessibilityLabel="Swap pickup and drop" onPress={onSwap} style={styles.swap} hitSlop={6}><AppIcon icon={ArrowUpDownIcon} size={18} color="#191919"/></Pressable>}
      </View>
      <View style={styles.route}>
        {anchors[1] > anchors[0] && <View pointerEvents="none" style={[styles.line, { top: anchors[0], height: anchors[1] - anchors[0] }]}/>}
        {(['pickup', 'drop'] as const).map((field, index) => {
          const location = field === 'pickup' ? pickup : drop;
          const contact = field === 'pickup' ? details.pickupContact : details.dropContact;
          return <View key={field} onLayout={event => measure(index, event)} style={styles.endpoint}>
            <View style={styles.markerColumn}><View style={index === 0 ? styles.pickupMarker : styles.dropMarker}/></View>
            <View style={styles.copy}>
              <View style={ui.spread}>
                <Text style={styles.label}>{translateCopy(index === 0 ? 'Pick up from' : 'Deliver to')}</Text>
                {onEdit && <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${field} address`} onPress={() => onEdit(field)} style={styles.editButton} hitSlop={6}><Text style={styles.edit}>{translateCopy('Edit')}</Text></Pressable>}
              </View>
              {!!contact.name && <Text style={styles.name}>{contact.name}</Text>}
              {!!contact.phone && <Text style={styles.phone}>+91 {contact.phone}</Text>}
              <Text style={styles.address}>{location?.addressLabel ?? translateCopy('Choose a location')}</Text>
            </View>
          </View>;
        })}
      </View>
    </View>
    {pickup && drop && onEdit && <View style={styles.summary}>
      <View style={styles.summaryItem}><Text style={styles.summaryLabel}>{translateCopy('Approx. distance')}</Text><Text style={styles.summaryValue}>{approximateDistance(pickup, drop)}</Text><Text style={styles.hint}>{translateCopy('Straight-line estimate')}</Text></View>
      <View style={styles.divider}/>
      <View style={styles.summaryItem}><View style={styles.etaTitle}><IconlyTimer size={14} color="#2D7C42"/><Text style={styles.summaryLabel}>{translateCopy('Est. pickup')}</Text></View><Text style={[styles.summaryValue, { color: '#2D7C42' }]}>~{SEND_PICKUP_ESTIMATE_MINUTES} {translateCopy('mins')}</Text><Text style={styles.hint}>{translateCopy('Subject to rider availability')}</Text></View>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  wrapper: { backgroundColor: '#EEEEF1', borderRadius: 22, overflow: 'hidden' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, gap: 15, borderWidth: 1, borderColor: '#EEEEF0' },
  heading: { fontFamily: APP_FONT.semibold, fontSize: 18, lineHeight: 24, color: '#191919' },
  route: { gap: 19 }, endpoint: { flexDirection: 'row', gap: 12 },
  markerColumn: { width: 14, alignItems: 'center', paddingTop: 6 },
  pickupMarker: { width: 12, height: 12, borderRadius: 6, borderWidth: 3, borderColor: '#1A1A1A', backgroundColor: '#FFFFFF' },
  dropMarker: { width: 12, height: 12, borderRadius: 3, backgroundColor: '#1A1A1A' },
  line: { position: 'absolute', width: 2, left: 6, backgroundColor: '#1A1A1A' },
  copy: { flex: 1, minWidth: 0, gap: 3 }, label: { fontFamily: APP_FONT.medium, fontSize: 12, lineHeight: 18, color: '#70747F' },
  name: { fontFamily: APP_FONT.semibold, fontSize: 14, lineHeight: 19, color: '#191919' },
  phone: { fontFamily: APP_FONT.medium, fontSize: 12, lineHeight: 18, color: '#70747F' },
  address: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 20, color: '#292929', marginTop: 3 },
  editButton: { minHeight: 28, minWidth: 36, alignItems: 'flex-end', justifyContent: 'center' },
  edit: { fontFamily: APP_FONT.semibold, fontSize: 12, lineHeight: 18, color: '#292929', textDecorationLine: 'underline' },
  swap: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#F7F7F9', justifyContent: 'center', alignItems: 'center' },
  summary: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 10 },
  summaryItem: { flex: 1, alignItems: 'center', gap: 3 }, divider: { width: 1, height: 38, backgroundColor: '#DCDDE2' },
  summaryLabel: { fontFamily: APP_FONT.medium, fontSize: 11, lineHeight: 16, color: '#6D717B' },
  summaryValue: { fontFamily: APP_FONT.semibold, fontSize: 14, lineHeight: 19, color: '#292929' },
  etaTitle: { flexDirection: 'row', alignItems: 'center', gap: 4 }, hint: { fontFamily: APP_FONT.regular, fontSize: 9, lineHeight: 13, color: '#777C87', textAlign: 'center' },
});
