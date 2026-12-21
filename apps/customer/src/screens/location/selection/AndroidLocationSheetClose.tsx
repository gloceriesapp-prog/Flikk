import { Pressable, StyleSheet, Text } from 'react-native';
import { translateCopy } from '../../../features/language/translate';

export function AndroidLocationSheetClose({ top, onClose, disabled = false }: { top: number; onClose: () => void; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Close')} disabled={disabled} onPress={onClose}
    style={[styles.close, { top: Math.max(0, top - 58) }]}>
    <Text style={styles.cross}>×</Text>
  </Pressable>;
}
const styles = StyleSheet.create({
  close: { position: 'absolute', left: '50%', transform: [{ translateX: -21 }], width: 42, height: 42, borderRadius: 21, backgroundColor: '#191A20', alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  cross: { color: '#FFFFFF', fontSize: 32, lineHeight: 36, includeFontPadding: false },
});
