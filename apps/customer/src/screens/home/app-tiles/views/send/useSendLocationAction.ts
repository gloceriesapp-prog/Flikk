import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../../navigation/types';
import { useAuthStore } from '../../../../../store/useAuthStore';
import { sendRouteReady, useSendRouteStore, type SendEndpoint } from '../../../../../features/send-route/store';
import type { ItemType } from '../../../../../features/send-route/details';

export function useSendLocationAction() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const openLocation = (field: SendEndpoint) => {
    const sendSelection = useSendRouteStore.getState().begin(field, useAuthStore.getState().sessionEpoch);
    navigation.navigate('SelectLocation', { sendSelection });
  };
  const chooseItem = (itemType: ItemType) => {
    const current = useSendRouteStore.getState();
    if (current.details.itemType !== itemType) current.updateDetails({ itemType });
    if (sendRouteReady(current.pickup, current.drop)) navigation.navigate('SendDeliveryDetails');
    else openLocation(current.pickup ? 'drop' : 'pickup');
  };
  return { openLocation, chooseItem };
}
