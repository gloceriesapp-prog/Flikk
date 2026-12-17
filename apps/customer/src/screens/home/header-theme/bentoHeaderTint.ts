import { create } from 'zustand';

// The All tab's header tint: the pale colour of the bento card now centred.
// The carousel writes it as cards change; HomeScreen uses it while All is
// showing. null until the carousel has a card (the shared green shows).
export const useBentoHeaderTint = create<{ color: string | null; setColor: (color: string | null) => void }>(set => ({
  color: null,
  setColor: color => set(state => (state.color === color ? state : { color })),
}));
