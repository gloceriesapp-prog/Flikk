import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../../store/useAuthStore';
import { fetchCustomerOnboarding, onboardingKey, saveCustomerOnboarding } from './api';

export function useCustomerOnboarding() {
  const customerId = useAuthStore(state => state.customerId);
  const signedIn = useAuthStore(state => !!state.accessToken);
  return useQuery({
    queryKey: onboardingKey(customerId),
    queryFn: ({ signal }) => fetchCustomerOnboarding(signal),
    enabled: signedIn && !!customerId,
    // OTP just succeeded. A stale NetInfo offline hint must not leave the
    // login gate paused indefinitely; the HTTP deadline still bounds failure.
    networkMode: 'always',
    staleTime: query => query.state.data?.supported === false ? 30_000 : Infinity,
    retry: false,
  });
}
export function useSaveCustomerOnboarding() {
  const customerId = useAuthStore(state => state.customerId);
  const epoch = useAuthStore(state => state.sessionEpoch);
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveCustomerOnboarding,
    onSuccess: state => {
      if (useAuthStore.getState().customerId !== customerId || useAuthStore.getState().sessionEpoch !== epoch) return;
      client.setQueryData(onboardingKey(customerId), state);
      // Name is stored in users.name, the existing Profile/Settings source.
      void client.invalidateQueries({ queryKey: ['profile', 'me', customerId] });
    },
  });
}
