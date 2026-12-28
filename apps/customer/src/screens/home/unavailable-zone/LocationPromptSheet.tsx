import { Location01Icon } from '@hugeicons/core-free-icons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCopy } from '../../../api/appConfig';
import { AppIcon } from '../../../components/AppIcon';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';
import type { LocationNeed } from './useLiveCoverage';

interface Props { need: LocationNeed | null; visible: boolean; onEnable: () => void; onClose: () => void }

/** Asks for location, with the wording and button that fix this phone's problem. */
export function LocationPromptSheet({ need, visible, onEnable, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const title = useCopy('serviceability.unavailable.promptTitle');
  const later = useCopy('serviceability.unavailable.promptLater');
  const text = {
    ask: { message: useCopy('serviceability.unavailable.promptAsk'), button: useCopy('serviceability.unavailable.promptAskButton') },
    settings: { message: useCopy('serviceability.unavailable.promptSettings'), button: useCopy('serviceability.unavailable.promptSettingsButton') },
    gps: { message: useCopy('serviceability.unavailable.promptGps'), button: useCopy('serviceability.unavailable.promptGpsButton') },
  }[need ?? 'ask'];

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel={later} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]} accessibilityViewIsModal>
        <View style={styles.badge}><AppIcon icon={Location01Icon} size={28} color={actionColors.fill} strokeWidth={2} /></View>
        <Text maxFontSizeMultiplier={1.25} style={styles.title}>{title}</Text>
        <Text maxFontSizeMultiplier={1.3} style={styles.message}>{text.message}</Text>
        <Pressable accessibilityRole="button" onPress={onEnable} className="self-stretch active:opacity-80">
          <View style={styles.button}><Text maxFontSizeMultiplier={1.25} style={styles.buttonText}>{text.button}</Text></View>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.later}>
          <Text maxFontSizeMultiplier={1.25} style={styles.laterText}>{later}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { alignItems: 'center', backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, paddingHorizontal: 20, paddingTop: 24 },
  badge: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: actionColors.soft },
  title: { fontFamily: APP_FONT.extrabold, fontSize: 20, lineHeight: 26, color: '#333333', textAlign: 'center', marginTop: 14 },
  message: { fontFamily: APP_FONT.regular, fontSize: 14, lineHeight: 20, color: '#5E5E5E', textAlign: 'center', marginTop: 6, marginBottom: 20 },
  button: { minHeight: 48, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, backgroundColor: actionColors.fill },
  buttonText: { fontFamily: APP_FONT.bold, fontSize: 15, color: '#FFFFFF', textAlign: 'center' },
  later: { minHeight: 44, marginTop: 4, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  laterText: { fontFamily: APP_FONT.bold, fontSize: 14, color: actionColors.fill },
});
