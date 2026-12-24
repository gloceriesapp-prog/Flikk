// Shared Udupi selection intent for the Home quick category, existing bento
// shortcuts and the delivery header. The former top mode switch is no longer
// mounted; choosing another quick category returns to the main catalogue.
import { create } from 'zustand';
import { useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';

export type HomeMode = 'gloceries' | 'udupi';

export const HOME_MODES: { id: HomeMode; label: string }[] = [
  { id: 'gloceries', label: 'Gloceries' },
  { id: 'udupi', label: 'Udupi' },
];

interface HomeModeState {
  mode: HomeMode;
  setMode: (mode: HomeMode) => void;
}

export const useHomeModeStore = create<HomeModeState>((set, get) => ({
  mode: 'gloceries',
  setMode: (mode) => {
    if (get().mode === mode) return;
    useHomeHeaderThemeStore.getState().setModeColor(mode === 'udupi');
    set({ mode });
  },
}));

// Compatibility for existing Udupi shortcuts; the category row owns navigation.
export { isUdupiTab } from '../data/udupiTab';
