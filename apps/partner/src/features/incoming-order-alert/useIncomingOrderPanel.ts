import { create } from 'zustand';

// Transient UI only; decisions and deadlines remain server-owned.
export const useIncomingOrderPanel = create<{ open: boolean; setOpen: (open: boolean) => void }>(set => ({
  open: false,
  setOpen: open => set({ open }),
}));
