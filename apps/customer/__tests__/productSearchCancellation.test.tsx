import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PropsWithChildren } from 'react';
import { apiRequest } from '../src/api/client';
import { useProductSearch } from '../src/screens/search/useProductSearch';

jest.mock('../src/api/client', () => ({ apiRequest: jest.fn() }));
jest.mock('../src/api/products', () => ({ mapApiProduct: (product: unknown) => product }));
jest.mock('../src/store/useLocationStore', () => ({ useLocationStore: (select: (state: unknown) => unknown) => select({ location: { latitude: 13.2, longitude: 74.7 } }) }));

it('cancels superseded search requests and cancels the remaining read on unmount', async () => {
  const requests: { path: string; signal?: AbortSignal }[] = [];
  jest.mocked(apiRequest).mockImplementation((path, options) => new Promise((_resolve, reject) => {
    requests.push({ path, signal: options?.signal });
    options?.signal?.addEventListener('abort', () => reject(new Error('cancelled')), { once: true });
  }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = await renderHook(({ query }: { query: string }) => useProductSearch(query), { wrapper, initialProps: { query: 'onion' } });
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(requests[0].signal).toBeDefined();
  await hook.rerender({ query: 'tomato' });
  await waitFor(() => expect(requests).toHaveLength(2));
  expect(requests[0].signal?.aborted).toBe(true);
  expect(requests[1].path).toContain('q=tomato');
  expect(requests[1].signal?.aborted).toBe(false);
  await act(() => hook.unmount());
  expect(requests[1].signal?.aborted).toBe(true);
  client.clear();
});
