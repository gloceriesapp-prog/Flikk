import { create } from 'zustand';
import type { AppTileId } from './appTiles';

// Which header tile is picked. HomeScreen turns this into the content shown
// below (a Home tab or a tile view); picking a quick category tab moves the
// tile back to Glo Now (or Meat & Seafood for the Meat tab).
export const useAppTileStore = create<{ selected: AppTileId; select: (id: AppTileId) => void }>(set => ({
  selected: 'glo-now',
  select: id => set(state => (state.selected === id ? state : { selected: id })),
}));
