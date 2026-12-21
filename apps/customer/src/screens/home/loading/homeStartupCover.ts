import { create } from 'zustand';

// Cover only initial shell/address resolution. Once navigation is usable,
// HomeScreen lifts this cover and the feed owns loading below the live header.
// HomeNavigationShell draws the cover.
export const useHomeStartupCover = create<{ covered: boolean; setCovered: (covered: boolean) => void }>(set => ({
  covered: true,
  setCovered: covered => set(state => (state.covered === covered ? state : { covered })),
}));
