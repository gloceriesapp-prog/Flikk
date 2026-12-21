import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI, useLanguageRender } from '../../../features/language/translate';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { IconlyChevronRight } from '../../../components/icons/iconly';
import { actionColors } from '../../../theme/tokens';
import { APP_FONT } from '../../../theme/fonts';
import { useLocationPanelLayout } from '../../location/selection/useLocationPanelLayout';
import { AndroidLocationSheetClose } from '../../location/selection/AndroidLocationSheetClose';
import { SavedDeliveryAddressCard } from './SavedDeliveryAddressCard';
import type { ApiAddress } from '../../../api/addresses';

interface Props {
  visible: boolean;
  addresses: ApiAddress[];
  selectedId?: string | null;
  selectingId: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
  onAddNew: () => void;
  onEdit?: (address: ApiAddress) => void;
}

// Presentation only: Cart owns saved-pin selection, repricing and availability.
export function AddressSelectSheet({ visible, addresses, selectedId, selectingId, onClose, onSelect, onAddNew, onEdit }: Props) {
  useLanguageRender();
  const busy = selectingId !== null;
  const panelLayout = useLocationPanelLayout();
  const android = Platform.OS === 'android';
  const close = () => { if (!busy) onClose(); };
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <View style={styles.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Close address selector')}
          disabled={busy} onPress={close} style={StyleSheet.absoluteFill} />
        {android && <AndroidLocationSheetClose top={panelLayout.marginTop} onClose={close} disabled={busy} />}
        <View accessibilityViewIsModal style={[styles.panel, android && styles.androidPanel, panelLayout]}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>{translateCopy('Select delivery location')}</Text>
            {!android && <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Close')} disabled={busy} onPress={close} style={styles.close}>
              <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="m6 6 12 12M6 18 18 6" stroke="#525866" strokeWidth={1.8} strokeLinecap="round" /></Svg>
            </Pressable>}
          </View>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <Pressable accessibilityRole="button" accessibilityLabel={translateUI('ui.5e5716158247750f', undefined, 'Add new address')}
              accessibilityState={{ disabled: busy }} disabled={busy} onPress={onAddNew} style={[styles.add, busy && styles.disabled]}>
              <Svg width={24} height={24} viewBox="0 0 24 24"><Path d="M12 5v14M5 12h14" stroke={actionColors.fill} strokeWidth={2} strokeLinecap="round" /></Svg>
              <Text style={styles.addText}>{translateCopy('Add new address')}</Text>
              <IconlyChevronRight size={20} color={actionColors.fill} />
            </Pressable>
            {addresses.map(address => <SavedDeliveryAddressCard key={address.id} address={address}
              selected={selectedId === undefined ? address.is_default : address.id === selectedId}
              busy={busy} selecting={selectingId === address.id} onSelect={onSelect} onEdit={onEdit} />)}
            {addresses.length === 0 && <Text style={styles.empty}>{translateCopy('No saved addresses yet. Add a delivery address to continue.')}</Text>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-start', backgroundColor: 'rgba(0,0,0,0.5)' },
  panel: { marginHorizontal: 12, borderRadius: 22, backgroundColor: '#F8F8FB', paddingTop: 15, paddingHorizontal: 14, overflow: 'hidden' },
  androidPanel: { marginHorizontal: 0, borderRadius: 0, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingTop: 18 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  title: { flex: 1, fontFamily: APP_FONT.bold, fontSize: 18, lineHeight: 24, color: '#1B2027' },
  close: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingBottom: 20 },
  add: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 15, backgroundColor: '#FFFFFF', borderRadius: 18, paddingHorizontal: 17, marginBottom: 14 },
  addText: { flex: 1, fontFamily: APP_FONT.semibold, fontSize: 14, lineHeight: 20, color: actionColors.fill },
  disabled: { opacity: 0.5 },
  empty: { fontFamily: APP_FONT.regular, fontSize: 13, lineHeight: 19, color: '#626774', padding: 12 },
});
