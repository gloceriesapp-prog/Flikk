import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';

export interface FeeAnchor { x: number; y: number; width: number; height: number }
export interface BillFeeExplanation { title: string; message: string; anchor: FeeAnchor }

/** Anchored overlay: no dimmed page or centred dialog. The modal catches
 * outside taps and Android Back without letting a dismissal activate checkout. */
export function BillFeeTooltip({ explanation, onClose }: { explanation: BillFeeExplanation | null; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const [bubbleHeight, setBubbleHeight] = useState(150);
  const bubbleWidth = Math.min(320, width - 48);
  const anchor = explanation?.anchor ?? { x: 24, y: height / 2, width: 100, height: 20 };
  const left = Math.max(24, Math.min(anchor.x - 8, width - bubbleWidth - 24));
  const above = anchor.y - bubbleHeight - 14 >= 48;
  const top = Math.max(48, Math.min(above ? anchor.y - bubbleHeight - 14 : anchor.y + anchor.height + 14, height - bubbleHeight - 48));
  const arrowLeft = Math.max(20, Math.min(anchor.x + anchor.width / 2 - left - 8, bubbleWidth - 36));
  return <Modal visible={!!explanation} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
    <View style={styles.root} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Close fee explanation" onPress={onClose} />
      <View testID="bill-fee-tooltip" style={[styles.bubble, { left, top, width: bubbleWidth }]}
        onLayout={event => setBubbleHeight(event.nativeEvent.layout.height)}>
        <ScrollView style={{ maxHeight: Math.max(100, height - 160) }} bounces={false}>
          <Text accessibilityRole="header" style={styles.title}>{explanation?.title}</Text>
          <Text style={styles.message}>{explanation?.message}</Text>
        </ScrollView>
        <View pointerEvents="none" style={[styles.arrow, { left: arrowLeft }, above ? { bottom: -7 } : { top: -7 }]} />
      </View>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  bubble: { position: 'absolute', padding: 16, borderRadius: 14, backgroundColor: '#1D2026', shadowColor: '#000000', shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.16, shadowRadius: 12, elevation: 10 },
  title: { fontFamily: APP_FONT.semibold, fontSize: 15, lineHeight: 22, color: '#FFFFFF', marginBottom: 5 },
  message: { fontFamily: APP_FONT.regular, fontSize: 15, lineHeight: 22, color: '#F0F0F2' },
  arrow: { position: 'absolute', width: 16, height: 16, borderRadius: 3, backgroundColor: '#1D2026', transform: [{ rotate: '45deg' }] },
});
