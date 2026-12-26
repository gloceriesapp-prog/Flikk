import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { registerAccountReset } from '../src/features/account-session/accountCache';
import { resetDeviceStores, stampCartOwner } from '../src/features/account-session/deviceReset';
import { useAuthStore } from '../src/store/useAuthStore';
import { useCartStore } from '../src/store/useCartStore';

// Restarting the app restores the session first and the cart afterwards. The
// cart must still be there.
const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const USER = '11111111-2222-4333-8444-555555555555';
const token = `${b64url({ alg: 'none' })}.${b64url({ sub: USER })}.sig`;
const item = { id: 'p1', productId: 'p1', storeId: 's1', name: 'Rice', weight: '1 kg', price: 60, quantity: 2 };

it('keeps a signed-in customer’s saved cart across a restart', async () => {
  await SecureStore.setItemAsync('gloceries_customer_session_v2', JSON.stringify({ version: 2, accessToken: token, refreshToken: 'r' }));
  await AsyncStorage.setItem('gloceries-cart', JSON.stringify({
    version: useCartStore.persist.getOptions().version,
    state: { items: [item], recentItemIds: ['p1'], lastAddedItemId: 'p1', preorder: null, ownerId: USER },
  }));
  registerAccountReset(resetDeviceStores);
  stampCartOwner();

  await useAuthStore.getState().hydrate();
  expect(useAuthStore.getState().customerId).toBe(USER);
  await useCartStore.persist.rehydrate();

  expect(useCartStore.getState().items.map((saved) => saved.name)).toEqual(['Rice']);
});
