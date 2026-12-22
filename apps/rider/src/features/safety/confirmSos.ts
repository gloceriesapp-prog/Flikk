// Emergency SOS, shared by the home header and the drop screen. Never fires
// on one accidental tap — the phone lives in a pocket or a bike mount — so it
// always asks first, then dials India's emergency helpline.

import { Alert, Linking } from 'react-native';
import { EMERGENCY_PHONE } from '../../data/support';

export function confirmSos() {
  Alert.alert('Emergency SOS', `This will call India's emergency helpline (${EMERGENCY_PHONE}). Only use this in a real emergency.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Call now', style: 'destructive', onPress: () => void Linking.openURL(`tel:${EMERGENCY_PHONE}`) },
  ]);
}
