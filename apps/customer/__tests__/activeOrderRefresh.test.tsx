import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { useActiveOrder } from '../src/features/active-order-tracker/useActiveOrder';

const mockFetch = jest.fn();
jest.mock('../src/api/orders', () => ({ fetchOrderHistory: () => mockFetch() }));
jest.mock('../src/store/useAuthStore', () => ({ useAuthStore: (pick: (state: { customerId: string }) => unknown) => pick({ customerId: 'c1' }) }));
jest.mock('../src/screens/purchase/data', () => ({ mapOrderGroup: (group: unknown) => group }));
jest.mock('../src/utils/tripLegs', () => ({ groupOrdersByTrip: (items: unknown[]) => items }));

function Card() { return <Text>{useActiveOrder()?.orderId ?? 'none'}</Text>; }

// The order card is not mounted while the customer checks out, so the history
// it cached is only marked stale. It must read again when it comes back.
it('shows an order placed while the card was not on screen', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(['my-orders', 'c1', ''], { pages: [{ items: [], nextCursor: null }], pageParams: [''] });
  await client.invalidateQueries({ queryKey: ['my-orders', 'c1'], refetchType: 'active' });
  mockFetch.mockResolvedValue({ items: [{ orderId: 'o1', status: 'placed', placedAtIso: '2026-12-24T09:00:00Z', isTrip: false }], nextCursor: null });
  const view = await render(<QueryClientProvider client={client}><Card /></QueryClientProvider>);
  await waitFor(() => expect(view.getByText('o1')).toBeTruthy());
  view.unmount();
  client.clear();
});
