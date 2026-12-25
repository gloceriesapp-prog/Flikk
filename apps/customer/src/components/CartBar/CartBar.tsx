import { useEffect, useMemo } from 'react';
import { cartPreviewItems } from './cartPreviewItems';
import { useWelcomeOffer } from '../../features/welcome-offer/useWelcomeOffer';
import { cartBarWelcomeMessage } from '../../features/welcome-offer/messages';
import { useDeliverySettings } from '../../api/deliverySettings';
import { freeDeliveryBarMessage } from './freeDeliveryBarMessage';
import { useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { selectCartTotalPrice, selectCartTotalQuantity, useCartStore } from '../../store/useCartStore';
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
  const welcome = useWelcomeOffer();
  const { data: deliverySettings } = useDeliverySettings();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const totalQuantity = useCartStore(selectCartTotalQuantity);
  const subtotal = useCartStore(selectCartTotalPrice);
  const items = useCartStore(state => state.items);
  const recentItemIds = useCartStore(state => state.recentItemIds);
  const previewItems = useMemo(() => cartPreviewItems(items, recentItemIds), [items, recentItemIds]);
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((state) => state.accessToken);
  const customerId = useAuthStore((state) => state.customerId);
  const hasItems = totalQuantity > 0;
  // Warm the address book as soon as the cart bar shows, so opening the cart
  // can ask for the bill straight away instead of first waiting for the
  // addresses. Skipped when the cached list is still fresh.
  useEffect(() => {
    if (hasItems && accessToken) void queryClient.prefetchQuery({ queryKey: ['addresses', customerId], queryFn: fetchAddresses });
  }, [hasItems, accessToken, customerId, queryClient]);
  if (!hasItems) return null;

  const openCart = () => {
    onBeforeNavigate?.();
    const { accessToken, customerId } = useAuthStore.getState();
    if (accessToken) void queryClient.prefetchQuery({ queryKey: ['addresses', customerId], queryFn: fetchAddresses });
    navigation.navigate('Cart');
  };
  const offerMessage = cartBarWelcomeMessage(welcome.data, subtotal) ?? freeDeliveryBarMessage(subtotal, deliverySettings);
  return <CartBarCard width={width - BOTTOM_NAV_HORIZONTAL_INSET * 2} quantity={totalQuantity} previewItems={previewItems}
    welcomeMessage={offerMessage} onPress={openCart} />;
}
