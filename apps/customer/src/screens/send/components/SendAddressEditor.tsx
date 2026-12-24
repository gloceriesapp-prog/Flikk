import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { normalizeIndianMobile } from '../../../features/send-route/details';
import { useSendRouteStore, type SendEndpoint } from '../../../features/send-route/store';
import { ui } from './SendScaffold';

export function SendAddressEditor({ field, onClose, onChangeLocation }: { field: SendEndpoint; onClose: () => void; onChangeLocation: () => void }) {
  const key = field === 'pickup' ? 'pickupContact' : 'dropContact';
  const initial = useSendRouteStore.getState().details[key];
  const location = useSendRouteStore(state => state[field]);
  const [name, setName] = useState(initial.name), [phone, setPhone] = useState(initial.phone), [error, setError] = useState('');
  const { bottom } = useSafeAreaInsets();
  const [visible, setVisible] = useState(true);
  const changingLocation = useRef(false), finished = useRef(false);
  function finishDismissal() {
    if (finished.current) return;
    finished.current = true;
    onClose();
    if (changingLocation.current) onChangeLocation();
  }
  function dismiss(changeLocation = false) {
    changingLocation.current = changeLocation;
    setVisible(false);
    if (Platform.OS !== 'ios') finishDismissal();
  }
  const label = field === 'pickup' ? 'Pickup' : 'Drop-off';
  function save() {
    if (!name.trim()) { setError('Enter the contact’s full name.'); return; }
    if (!/^[6-9]\d{9}$/.test(phone)) { setError('Enter a valid 10-digit mobile number.'); return; }
    useSendRouteStore.getState().updateDetails({ [key]: { name: name.trim(), phone } });
    dismiss();
  }
  return <Modal testID="send-address-editor" visible={visible} transparent animationType="slide" onDismiss={finishDismissal} onRequestClose={() => dismiss()}>
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable accessibilityRole="button" accessibilityLabel="Dismiss address editor" onPress={() => dismiss()} style={StyleSheet.absoluteFill}/>
      <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: Math.max(bottom, 16) }]}>
        <ScrollView keyboardShouldPersistTaps="handled" style={{flexGrow:0}} contentContainerStyle={{gap:14}}>
        <View style={ui.spread}><Text style={ui.title}>{translateCopy(field === 'pickup' ? 'Pickup details' : 'Delivery details')}</Text><Pressable accessibilityRole="button" accessibilityLabel="Close address editor" onPress={() => dismiss()} hitSlop={10}><Text style={ui.text}>✕</Text></Pressable></View>
        <Text style={ui.text}>{location?.addressLabel}</Text>
        <Pressable accessibilityRole="button" onPress={() => dismiss(true)}><Text style={[ui.label, { color: '#F81947' }]}>{translateCopy('Change location')}</Text></Pressable>
        <TextInput accessibilityLabel={`${label} contact name`} placeholder={translateCopy('Full name')} autoComplete="name" value={name} maxLength={80} onChangeText={setName} style={ui.input}/>
        <View style={ui.row}><Text style={ui.text}>+91</Text><TextInput accessibilityLabel={`${label} phone number`} placeholder={translateCopy('Mobile number')} keyboardType="phone-pad" value={phone} maxLength={18} onChangeText={value => setPhone(normalizeIndianMobile(value))} style={[ui.input, { flex: 1 }]}/></View>
        {!!error && <Text accessibilityRole="alert" style={ui.error}>{translateCopy(error)}</Text>}
        <Pressable accessibilityRole="button" onPress={save} style={ui.action}><Text style={ui.actionText}>{translateCopy('Save details')}</Text></Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
const styles = StyleSheet.create({ overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }, sheet: { maxHeight: '92%', padding: 20, backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24 } });
