// Orders whose rate card the customer closed with ×. On-device only (same
// zustand persist + AsyncStorage pattern as useLikedStoresStore) so a closed
// card stays closed across app restarts inside its 15-minute window.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// The window is short, so only the latest few ids can ever matter.
const KEEP = 20;

interface RateCardDismissalsState {
  ids: string[];
  dismiss: (orderId: string) => void;
}

export const useRateCardDismissals = create<RateCardDismissalsState>()(
  persist(
    set => ({
      ids: [],
      dismiss: orderId => set(state => ({ ids: [orderId, ...state.ids.filter(id => id !== orderId)].slice(0, KEEP) })),
    }),
    { name: 'gloceries-rate-card-dismissals', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
