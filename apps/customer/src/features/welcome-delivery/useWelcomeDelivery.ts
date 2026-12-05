import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import type { WelcomeDeliveryStatus } from './message';
export { welcomeDeliveryMessage, type WelcomeDeliveryStatus } from './message';
export function useWelcomeDelivery() {
  const customerId = useAuthStore(state => state.customerId);
  const epoch = useAuthStore(state => state.sessionEpoch);
  const signedIn = useAuthStore(state => !!state.accessToken && !state.isGuest);
  return useQuery({ queryKey: ['welcome-delivery', customerId, epoch], enabled: signedIn && !!customerId,
    queryFn: () => apiRequest<WelcomeDeliveryStatus>('/checkout/welcome-delivery'), staleTime: 60_000,
    gcTime: 5*60_000, retry: false });
}
