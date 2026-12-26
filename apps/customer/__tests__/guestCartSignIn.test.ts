import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerAccountReset } from '../src/features/account-session/accountCache';
import { resetDeviceStores, stampCartOwner } from '../src/features/account-session/deviceReset';
import { useAuthStore } from '../src/store/useAuthStore';
import { useCartStore } from '../src/store/useCartStore';

const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
const tokenFor = (sub: string) => `${b64url({ alg: 'none' })}.${b64url({ sub })}.sig`;
const FIRST = '11111111-2222-4333-8444-555555555555';
const SECOND = '99999999-2222-4333-8444-555555555555';
const product = { id: 'p1', storeId: 's1', name: 'Rice', weight: '1 kg', price: 60 };

registerAccountReset(resetDeviceStores);
stampCartOwner();

it('keeps a guest cart through sign-in and saves it for that account', async () => {
  await useAuthStore.getState().hydrate();
  useCartStore.getState().addItem(product);
  await useAuthStore.getState().setSession(tokenFor(FIRST), 'r1');
  expect(useCartStore.getState().items.map((item) => item.name)).toEqual(['Rice']);
  await Promise.resolve();
  const saved = JSON.parse((await AsyncStorage.getItem('gloceries-cart')) as string);
  expect(saved.state.ownerId).toBe(FIRST);
  expect(saved.state.items).toHaveLength(1);
});

it('never carries one account’s cart into another', async () => {
  await useAuthStore.getState().setSession(tokenFor(SECOND), 'r2');
  expect(useCartStore.getState().items).toEqual([]);
});
