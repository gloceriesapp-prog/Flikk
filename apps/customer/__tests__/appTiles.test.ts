import { appTileItems, isTileView , TILE_FILL } from '../src/screens/home/app-tiles/appTiles';
import { mergePujaResults } from '../src/screens/home/app-tiles/views/puja/usePujaProducts';

import { TILE_HEADER_TINTS, headerForegroundFor } from '../src/screens/home/header-theme/homeHeaderPalette';

const tab = (id: string, contentKey?: string) => ({ id, name: id, contentKey, tiles: [], banners: [] }) as never;

it('lists the header tiles in order, with Meat & Seafood tied to the Meat tab', () => {
  const items = appTileItems([tab('t-fresh', 'fresh'), tab('t-meat', 'meat')]);
  expect(items.map(item => item.id)).toEqual(['glo-now', 'meat', 'puja', 'preorder', 'send']);
  expect(items.find(item => item.id === 'meat')?.tabId).toBe('t-meat');
  expect(appTileItems([]).map(item => item.id)).toEqual(['glo-now', 'puja', 'preorder', 'send']);
});

it('shows Puja, Pre order and Send as their own in-place views; Glo Now and Meat use Home tabs', () => {
  expect(['glo-now', 'meat', 'puja', 'preorder', 'send'].map(id => isTileView(id as never))).toEqual([false, false, true, true, true]);
});

it('lists each puja product once and drops unavailable ones', () => {
  const p = (id: string, isAvailable = true) => ({ id, isAvailable }) as never;
  expect(mergePujaResults([[p('a'), p('b')], undefined, [p('b'), p('c', false), p('d')]]).map((x: { id: string }) => x.id)).toEqual(['a', 'b', 'd']);
});

it('gives Puja and Send a pale header, Pre order deep teal, and picked tiles a fill white text reads on', () => {
  expect(headerForegroundFor(TILE_HEADER_TINTS.puja)).toBe('#101C10');
  expect(headerForegroundFor(TILE_HEADER_TINTS.send)).toBe('#101C10');
  expect(headerForegroundFor(TILE_HEADER_TINTS.preorder)).toBe('#FFFFFF');
  for (const [, deep] of Object.values(TILE_FILL)) expect(headerForegroundFor(deep)).toBe('#FFFFFF');
});
