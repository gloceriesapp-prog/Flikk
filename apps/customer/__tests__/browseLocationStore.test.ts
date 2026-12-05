import { useLocationStore } from '../src/store/useLocationStore';
const mockReset = jest.fn(async (_options: { predicate: (query: { queryKey: readonly unknown[] }) => boolean }) => {});
jest.mock('../src/features/account-session/accountCache', () => ({ accountQueryClient: () => ({ resetQueries: mockReset }) }));
jest.mock('expo-secure-store', () => ({ setItemAsync: jest.fn(async () => {}), getItemAsync: jest.fn(async () => null), deleteItemAsync: jest.fn(async () => {}) }));
const pin = { latitude: 13, longitude: 74, addressLabel: 'Old street', city: 'Udupi', source: 'manual' as const };
beforeEach(() => { mockReset.mockClear(); useLocationStore.setState({ location: pin }); });
it('saves new address display text without resetting catalogue or layout queries', async () => {
  await useLocationStore.getState().setLocation({ ...pin, addressLabel: 'Updated house name' });
  expect(mockReset).not.toHaveBeenCalled();
  expect(useLocationStore.getState().location?.addressLabel).toBe('Updated house name');
});
it('resets only location-dependent browse data after a real map-pin change', async () => {
  await useLocationStore.getState().setLocation({ ...pin, latitude: 13.01 });
  const predicate = mockReset.mock.calls[0][0].predicate;
  expect(predicate({ queryKey: ['home', 'picks'] })).toBe(true);
  expect(predicate({ queryKey: ['home', 'sections'] })).toBe(false);
  expect(predicate({ queryKey: ['home-content'] })).toBe(false);
});
