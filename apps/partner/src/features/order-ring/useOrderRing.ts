// App-side half of the ring: stop it whenever the app is in front (the owner
// is looking; the in-app new-order alert takes over).

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { orderRingSupported, stopRinging } from './orderRing';

export function useOrderRing(): void {
  useEffect(() => {
    if (!orderRingSupported) return;
    void stopRinging();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void stopRinging(); });
    return () => subscription.remove();
  }, []);
}
