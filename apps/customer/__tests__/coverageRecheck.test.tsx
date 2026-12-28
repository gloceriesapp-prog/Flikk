import { renderHook } from '@testing-library/react-native';
import { useNearestStore } from '../src/screens/home/useNearestStore';

let mockQuery: { data?: unknown; isSuccess: boolean; isError: boolean };
jest.mock('@tanstack/react-query', () => ({ useQuery: () => ({ isLoading: false, refetch: jest.fn(), ...mockQuery }), queryOptions: (o: unknown) => o }));
// Only the query's shape matters here, not the real request or the API client.
jest.mock('../src/screens/home/nearby-stores/nearbyStoresQuery', () => ({ nearbyStoresQuery: () => ({ queryKey: ['nearby'] }) }));
jest.mock('../src/store/useLocationStore', () => ({
  useLocationStore: (pick: (s: unknown) => unknown) => pick({ location: { latitude: 13, longitude: 74, addressLabel: 'x', city: 'x' } }),
}));

it('stays outside while rechecking after a move, and opens once a shop is found', async () => {
  const checking = { isSuccess: false, isError: false };
  mockQuery = { isSuccess: true, isError: false, data: null };
  const view = await renderHook(() => useNearestStore());
  expect(view.result.current.isServiceable).toBe(false);

  mockQuery = checking;
  await view.rerender({});
  expect(view.result.current).toMatchObject({ isServiceable: false, serviceability: 'unavailable' });

  mockQuery = { isSuccess: true, isError: false, data: { id: 's1', name: 'Shop' } };
  await view.rerender({});
  expect(view.result.current).toMatchObject({ isServiceable: true, serviceability: 'available' });

  mockQuery = checking;
  await view.rerender({});
  expect(view.result.current).toMatchObject({ isServiceable: true, serviceability: 'checking' });
});
