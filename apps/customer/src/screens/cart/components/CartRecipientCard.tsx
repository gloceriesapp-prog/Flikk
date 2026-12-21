import { Pressable, StyleSheet, View } from 'react-native';
import type { ApiAddress } from '../../../api/addresses';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';

interface Props {
  address: Pick<ApiAddress, 'recipient_name' | 'recipient_phone'> | null;
  disabled?: boolean;
  onChange: () => void;
}

// The selected checkout address owns the recipient. Do not keep a separate
// display-only contact that could diverge from the person on the order.
export function CartRecipientCard({ address, disabled = false, onChange }: Props) {
  const name = address?.recipient_name.trim();
  const phone = address?.recipient_phone?.trim();
  return <View style={styles.card}>
    <View style={styles.details}>
      <Text style={styles.title}>
        {translateCopy('Order for')}
        {!!name && <Text>{` ${name}`}</Text>}
        {!!phone && <Text style={styles.phone}>{`, ${phone}`}</Text>}
      </Text>
      {!phone && <Text style={styles.hint}>{translateCopy('Add a name and mobile number for delivery.')}</Text>}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Change order recipient')}
      accessibilityState={{ disabled }} disabled={disabled} onPress={onChange}
      hitSlop={4} style={[styles.action, disabled && styles.disabled]}>
      <Text style={styles.actionText}>{translateCopy('Change')}</Text>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20, backgroundColor: '#FFFFFF' },
  details: { flex: 1, minWidth: 0 },
  title: { fontFamily: APP_FONT.semibold, fontSize: 14, lineHeight: 21, color: '#252A34' },
  phone: { fontFamily: APP_FONT.medium },
  hint: { fontFamily: APP_FONT.regular, fontSize: 12, lineHeight: 17, color: '#626774', marginTop: 2 },
  action: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 2 },
  actionText: { fontFamily: APP_FONT.semibold, fontSize: 14, color: actionColors.fill },
  disabled: { opacity: 0.45 },
});
