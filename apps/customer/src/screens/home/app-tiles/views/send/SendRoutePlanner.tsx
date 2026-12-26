import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../../../../navigation/types';
import { sendRouteReady, useSendRouteStore } from '../../../../../features/send-route/store';
import { SEND_BOOKING_OPEN } from '../../../../../features/send-route/booking';
import { useSendLocationAction } from './useSendLocationAction';
import { SendRouteCard } from './SendRouteCard';

export function SendRoutePlanner() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const pickup = useSendRouteStore(state => state.pickup);
  const drop = useSendRouteStore(state => state.drop);
  const ready = sendRouteReady(pickup, drop);
  const { openLocation } = useSendLocationAction();
  // Without handlers the card shows no route and answers "coming soon".
  if (!SEND_BOOKING_OPEN) return <SendRouteCard />;
  return <SendRouteCard pickupAddress={pickup?.addressLabel} dropAddress={drop?.addressLabel}
    onPickupPress={() => openLocation('pickup')} onDropPress={() => openLocation('drop')} onSwap={useSendRouteStore.getState().swap}
    canContinue={ready} onContinue={() => {
      const current = useSendRouteStore.getState();
      if (!sendRouteReady(current.pickup, current.drop)) return;
      navigation.navigate('SendDeliveryDetails');
    }} />;
}
