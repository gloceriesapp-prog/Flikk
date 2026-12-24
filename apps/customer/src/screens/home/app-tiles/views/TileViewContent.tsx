import { PreorderView } from './preorder/PreorderView';
import type { TileView } from '../appTiles';
import { PujaView } from './puja/PujaView';
import { SendView } from './send/SendView';

// What Home shows below the header for a tile with its own view.
export function TileViewContent({ view }: { view: TileView }) {
  if (view === 'preorder') return <PreorderView />;
  if (view === 'puja') return <PujaView />;
  return <SendView />;
}
