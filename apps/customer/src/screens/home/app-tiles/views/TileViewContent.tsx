import { PreorderTabContent } from '../../preorders/PreorderTabContent';
import type { TileView } from '../appTiles';
import { PujaView } from './puja/PujaView';
import { SendView } from './send/SendView';

// What Home shows below the header for a tile with its own view.
export function TileViewContent({ view }: { view: TileView }) {
  if (view === 'preorder') return <PreorderTabContent />;
  if (view === 'puja') return <PujaView />;
  return <SendView />;
}
