import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// The live order update the person has already looked at, kept across restarts.
export const useSeenOrderStore = create<{ seen: string | null; markSeen: (key: string) => void }>()(
  persist(set => ({ seen: null, markSeen: key => set({ seen: key }) }),
    { name: 'gloceries_seen_order_update', storage: createJSONStorage(() => AsyncStorage) }),
);
