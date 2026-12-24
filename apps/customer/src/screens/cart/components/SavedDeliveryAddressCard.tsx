import { Alert, ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI } from '../../../features/language/translate';
import Svg, { Path, Circle } from 'react-native-svg';
import { IconlyUpload } from '../../../components/icons/iconly';
import { mapAddressLabel } from '../../../features/delivery-address/mapAddress';
import { actionColors } from '../../../theme/tokens';
import { APP_FONT } from '../../../theme/fonts';
import type { ApiAddress } from '../../../api/addresses';

interface Props {
  address: ApiAddress;
  selected: boolean;
  busy: boolean;
  selecting: boolean;
  onSelect: (id: string) => void;
  onEdit?: (address: ApiAddress) => void;
  onShare?: () => void;
  distance?: string;
}

export function SavedDeliveryAddressCard({ address, selected, busy, selecting, onSelect, onEdit, onShare, distance }: Props) {
  const detail = [address.line1.trim(), mapAddressLabel(address)]
    .filter((value, index, all) => value && all.indexOf(value) === index).join(', ');
  const recipient = [address.recipient_name, address.recipient_phone].filter(Boolean).join(', ');
  return (
    <View style={[styles.card, selected && styles.selected]}>
      <View style={styles.header}>
        <View style={styles.icon}><Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}><Path d="M3 10.5 12 3l9 7.5-1.5 1.8-1.2-1V21h-4.6v-6h-3.4v6H5.7v-9.7l-1.2 1Z" fill="#20252B"/></Svg></View>
        <View style={styles.labelRow}>
          <Text numberOfLines={1} style={styles.title}>{address.label || translateCopy('Delivery address')}</Text>
          {!!distance && <Text style={styles.distance}>{distance}</Text>}
        </View>
        {onShare && <Pressable accessibilityRole="button" accessibilityLabel={translateUI('address.share', {value1:address.label}, 'Share {value1} address')} onPress={onShare} disabled={busy} style={styles.edit}><IconlyUpload size={21} color="#3C465C"/></Pressable>}
        {onEdit && <Pressable accessibilityRole="button"
          accessibilityLabel={translateUI('cart.editAddress', { value1: address.label }, 'Edit {value1} address')}
          disabled={busy} onPress={() => Alert.alert(address.label || translateCopy('Delivery address'), undefined, [{text:translateCopy('Edit address'),onPress:()=>onEdit(address)},{text:translateCopy('Cancel'),style:'cancel'}])} style={styles.more}>
          <Svg width={20} height={24} viewBox="0 0 20 24" accessible={false}>{[5,12,19].map(cy=><Circle key={cy} cx={10} cy={cy} r={1.7} fill="#3C465C"/>)}</Svg>
        </Pressable>}
      </View>
      <Pressable accessibilityRole="button"
        accessibilityLabel={translateUI('ui.83fdc50c5f93f8a8', { value1: address.label }, 'Deliver to {value1}')}
        accessibilityState={{ selected, disabled: busy, busy: selecting }} disabled={busy}
        onPress={() => onSelect(address.id)} style={styles.body}>
        <View style={styles.detailRow}>
          <Text style={styles.detail}>{detail}</Text>
          {selecting && <ActivityIndicator color={actionColors.fill} />}
        </View>
        {!!recipient && <View style={styles.recipientRow}><Text style={styles.recipient}>{recipient}</Text></View>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#1B2027', overflow: 'hidden', marginBottom: 14 },
  selected: { borderColor: '#1B2027', borderWidth: 1.5 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: '#F0F0F5' },
  icon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 1, borderColor: '#E3E4E9', backgroundColor: '#FFFFFF' },
  labelRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flexShrink: 1, fontFamily: APP_FONT.semibold, fontSize: 14, lineHeight: 20, color: '#1B2027' },
  distance: { fontFamily: APP_FONT.bold, fontSize: 10.5, lineHeight: 14, color: '#20252B', backgroundColor: '#FFFFFF', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 4 },
  edit: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  more: { minHeight: 44, width: 24, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 14, paddingVertical: 14 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  detail: { flex: 1, fontFamily: APP_FONT.regular, fontSize: 14, lineHeight: 21, color: '#252A34' },
  recipientRow: { borderTopWidth: 1, borderColor: '#EDEEF3', borderStyle: 'dashed', paddingTop: 10, marginTop: 12 },
  recipient: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 18, color: '#30394E' },
});
