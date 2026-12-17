import { create } from 'zustand';

// While Home is first opening, one full-screen skeleton covers the header,
// tabs, feed and bottom bar so everything appears together. HomeScreen owns
// when it lifts; HomeNavigationShell draws it.
export const useHomeStartupCover = create<{ covered: boolean; setCovered: (covered: boolean) => void }>(set => ({
  covered: true,
  setCovered: covered => set(state => (state.covered === covered ? state : { covered })),
}));
