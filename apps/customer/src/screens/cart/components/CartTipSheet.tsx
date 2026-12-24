import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';
import { RiderTipCard } from './RiderTipCard';

export function CartTipSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
    <View style={styles.root} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close rider tip" onPress={onClose} />
      <View style={styles.sheet}>
        {/* Only mount while open, so the existing tip preference effect is not duplicated. */}
        {visible && <RiderTipCard />}
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.done}><Text style={styles.doneText}>Done</Text></Pressable>
      </View>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: '#FFFFFF', padding: 16, paddingBottom: 32, gap: 12, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  done: { minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 14, backgroundColor: actionColors.fill },
  doneText: { fontFamily: APP_FONT.semibold, fontSize: 15, color: '#FFFFFF' },
});
