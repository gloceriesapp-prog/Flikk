import { useMemo } from 'react';
import { cartPreviewItems } from './cartPreviewItems';
import { useWelcomeDelivery, welcomeDeliveryMessage } from '../../features/welcome-delivery/useWelcomeDelivery';
import { useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { selectCartTotalQuantity, useCartStore } from '../../store/useCartStore';
import { fetchAddresses } from '../../api/addresses';
import { useAuthStore } from '../../store/useAuthStore';
import type { AppStackParamList } from '../../navigation/types';
import { CartBarCard } from './CartBarCard';
import { BOTTOM_NAV_HORIZONTAL_INSET } from '../BottomNavBar/layout';

interface Props {
  // Close a native picker before navigating to the screen beneath it.
  onBeforeNavigate?: () => void;
}

/** One cart preview across browse pages and product pickers, on both platforms. */
export function CartBar({ onBeforeNavigate }: Props) {
  const { width } = useWindowDimensions();
  const welcome = useWelcomeDelivery();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const totalQuantity = useCartStore(selectCartTotalQuantity);
  const items = useCartStore(state => state.items);
  const recentItemIds = useCartStore(state => state.recentItemIds);
  const previewItems = useMemo(() => cartPreviewItems(items, recentItemIds), [items, recentItemIds]);
  const queryClient = useQueryClient();
  if (totalQuantity === 0) return null;

  const openCart = () => {
    onBeforeNavigate?.();
    const { accessToken, customerId } = useAuthStore.getState();
    if (accessToken) void queryClient.prefetchQuery({ queryKey: ['addresses', customerId], queryFn: fetchAddresses });
    navigation.navigate('Cart');
  };
  return <CartBarCard width={width - BOTTOM_NAV_HORIZONTAL_INSET * 2} quantity={totalQuantity} previewItems={previewItems}
    welcomeMessage={welcomeDeliveryMessage(welcome.data)} onPress={openCart} />;
}
