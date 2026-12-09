import { act, renderHook, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { useCustomerOnboarding } from '../src/features/customer-onboarding/useCustomerOnboarding';
import { fetchCustomerOnboarding } from '../src/features/customer-onboarding/api';
import type { ReactNode } from 'react';
jest.mock('../src/store/useAuthStore', () => ({ useAuthStore: (select: (s: unknown) => unknown) => select({ customerId: 'customer', accessToken: 'test-only-token' }) }));
jest.mock('../src/features/customer-onboarding/api', () => ({
  onboardingKey: (id: string) => ['customer-onboarding', id],
  fetchCustomerOnboarding: jest.fn(), saveCustomerOnboarding: jest.fn(),
}));
const fetchState = jest.mocked(fetchCustomerOnboarding);
let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) { return <QueryClientProvider client={client}>{children}</QueryClientProvider>; }
beforeEach(() => { client = new QueryClient(); fetchState.mockReset(); });
afterEach(() => { client.clear(); onlineManager.setOnline(true); });
it('runs the account check even when native reachability is stale-offline after OTP', async () => {
  onlineManager.setOnline(false);
  fetchState.mockResolvedValue({ required: true, step: 'name', name: null, age: null });
  const view = await renderHook(() => useCustomerOnboarding(), { wrapper: Wrapper });
  await waitFor(() => expect(view.result.current.isSuccess).toBe(true));
  expect(fetchState).toHaveBeenCalledTimes(1);
  expect(view.result.current.data?.step).toBe('name');
});
it('exposes failed requests immediately and makes explicit retry work while offline', async () => {
  onlineManager.setOnline(false);
  fetchState.mockRejectedValueOnce(new Error('Timed out'));
  const view = await renderHook(() => useCustomerOnboarding(), { wrapper: Wrapper });
  await waitFor(() => expect(view.result.current.isError).toBe(true));
  expect(fetchState).toHaveBeenCalledTimes(1);
  fetchState.mockResolvedValue({ required: false, step: 'complete', name: null, age: null });
  await act(async () => { await view.result.current.refetch(); });
  await waitFor(() => expect(view.result.current.isSuccess).toBe(true));
});
