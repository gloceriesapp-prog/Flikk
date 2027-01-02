import { StyleSheet, View } from 'react-native';
import { useDeliveryWindow } from '../../../../api/deliverySettings';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import { MANAGED_FONT } from '../../../../theme/fonts';
import { headerDeliveryCategories, useHeaderDeliveryScope } from '../../top-header/headerDeliveryScope';

// "Delivered in [25] mins!": the minutes in a small red tag, the same time
// the header shows (Meat's own window on the Meat tab).
export function BandDeliveryLine({ color, compact = false }: { color: string; compact?: boolean }) {
  const meat = useHeaderDeliveryScope(state => state.meat);
  const { min, max } = useDeliveryWindow(headerDeliveryCategories('Home', meat, false));
  const minutes = max && max > min ? `${min}–${max}` : `${min}`;
  return <View style={[styles.row, compact && { marginTop: 4 }]} accessible accessibilityLabel={`${translateCopy('Delivered in')} ${minutes} ${translateCopy('mins!')}`}>
    <Text style={[styles.text, compact && styles.small, { color }]}>{translateCopy('Delivered in')} </Text>
    <View style={styles.tag}><Text style={[styles.tagText, compact && styles.small]}>{minutes}</Text></View>
    <Text style={[styles.text, compact && styles.small, { color }]}>{translateCopy('mins!')}</Text>
  </View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', marginTop: 8 },
  text: { fontFamily: MANAGED_FONT.medium, fontSize: 14, lineHeight: 18 },
  small: { fontSize: 11.5, lineHeight: 15 },
  tag: { backgroundColor: '#F81947', borderRadius: 4, borderWidth: 1, borderColor: '#101C10', paddingHorizontal: 3, marginRight: 2 },
  tagText: { fontFamily: MANAGED_FONT.extrabold, fontSize: 13, lineHeight: 16, color: '#FFFFFF' },
});
