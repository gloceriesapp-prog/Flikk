import { useQuery } from '@tanstack/react-query';
import { fetchGuestWelcomeOffer, fetchWelcomeOffer } from '../../api/welcomeOffer';
import { useAuthStore } from '../../store/useAuthStore';

// The server decides who sees the offer, which step is open and when it ends.
export function useWelcomeOffer() {
  const customerId = useAuthStore(state => state.customerId);
  const epoch = useAuthStore(state => state.sessionEpoch);
  const signedIn = useAuthStore(state => !!state.accessToken && !state.isGuest);
  return useQuery({ queryKey: ['welcome-offer', signedIn ? customerId : 'guest', epoch], enabled: !signedIn || !!customerId,
    queryFn: signedIn ? fetchWelcomeOffer : fetchGuestWelcomeOffer, staleTime: 60_000, gcTime: 5 * 60_000, retry: false, refetchOnWindowFocus: true });
}
