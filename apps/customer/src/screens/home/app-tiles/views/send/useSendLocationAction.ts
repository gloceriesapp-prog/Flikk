import { Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../../navigation/types';
import { useAuthStore } from '../../../../../store/useAuthStore';
import { sendRouteReady, useSendRouteStore, type SendEndpoint } from '../../../../../features/send-route/store';
import { SEND_BOOKING_OPEN } from '../../../../../features/send-route/booking';
import { translateCopy } from '../../../../../features/language/translate';
import type { ItemType } from '../../../../../features/send-route/details';

export function useSendLocationAction() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const comingSoon = () => Alert.alert(translateCopy('Glo Send'), translateCopy('Pickup and drop booking is coming soon.'));
  const openLocation = (field: SendEndpoint) => {
    if (!SEND_BOOKING_OPEN) return comingSoon();
    const sendSelection = useSendRouteStore.getState().begin(field, useAuthStore.getState().sessionEpoch);
    navigation.navigate('SelectLocation', { sendSelection });
  };
  const chooseItem = (itemType: ItemType) => {
    if (!SEND_BOOKING_OPEN) return comingSoon();
    const current = useSendRouteStore.getState();
    if (current.details.itemType !== itemType) current.updateDetails({ itemType });
    if (sendRouteReady(current.pickup, current.drop)) navigation.navigate('SendDeliveryDetails');
    else openLocation(current.pickup ? 'drop' : 'pickup');
  };
  return { openLocation, chooseItem };
}
