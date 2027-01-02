import { expect, it } from 'vitest';
import { matchesStoreSearch } from '../../../apps/admin/src/lib/supabase/stores';

const stores = [
  { storeCode: 'AD-4827', name: 'Local Test Shop A', ownerName: 'Test Owner', phone: '', city: 'Kaup', district: 'Udupi' },
  { storeCode: 'AD-4828', name: 'Local Test Shop B', ownerName: 'Test Owner', phone: '', city: 'Kaup', district: 'Udupi' },
];
it('finds exactly the requested store by short ID, ignoring case and surrounding space', () => {
  expect(stores.filter(store => matchesStoreSearch(store, '  ad-4827 '))).toEqual([stores[0]]);
  expect(stores.filter(store => matchesStoreSearch(store, 'AD-9999'))).toEqual([]);
});
it('keeps name and area searches working for older responses without a short ID', () => {
  const legacy = { ...stores[0], storeCode: undefined };
  expect(matchesStoreSearch(legacy, 'test shop a')).toBe(true);
  expect(matchesStoreSearch(legacy, 'udupi')).toBe(true);
  expect(matchesStoreSearch(legacy, 'AD-4827')).toBe(false);
});
