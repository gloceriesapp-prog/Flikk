import { APP_TILE, WIDE_TILE_HEIGHT, WIDE_TILE_RADIUS, appTileDimensions, appTileItems, appTileSize, isTileView, TILE_FILL } from '../src/screens/home/app-tiles/appTiles';
import { mergePujaResults } from '../src/screens/home/app-tiles/views/puja/usePujaProducts';

import { TILE_HEADER_TINTS, headerForegroundFor } from '../src/screens/home/header-theme/homeHeaderPalette';

const tab = (id: string, contentKey?: string) => ({ id, name: id, contentKey, tiles: [], banners: [] }) as never;

it.each([320, 360, 402, 430])('shows four complete cards and a small fifth preview at %s dp', width => {
  const size = appTileSize(width, 5);
  const fifthStart = APP_TILE.inset + 4 * (size + APP_TILE.gap);
  expect(fifthStart).toBeLessThan(width);
  expect(width - fifthStart).toBeGreaterThan(0);
  expect(width - fifthStart).toBeLessThan(size * 0.27);
  const fourthEnd = APP_TILE.inset + 4 * size + 3 * APP_TILE.gap;
  expect(fourthEnd).toBeLessThan(width);
});

it('fits all cards without clipping when Meat is unavailable and only four tiles remain', () => {
  const width = 360, size = appTileSize(width, 4);
  expect(2 * APP_TILE.inset + 4 * size + 3 * APP_TILE.gap).toBeLessThanOrEqual(width);
});

it('lists the visible header tiles in order, with Meat & Seafood tied to the Meat tab', () => {
  const items = appTileItems([tab('t-fresh', 'fresh'), tab('t-meat', 'meat')]);
  // Pooja & Flowers, Pre order, and Send are temporarily hidden; their code and products stay intact.
  expect(items.map(item => item.id)).toEqual(['glo-now', 'meat']);
  expect(items.find(item => item.id === 'meat')?.tabId).toBe('t-meat');
  expect(appTileItems([]).map(item => item.id)).toEqual(['glo-now']);
});

it('keeps hidden tiles hidden even if a remote verticals payload still has enabled: true', () => {
  const { normalizeVerticals } = require('../../../packages/home-content/verticals.js');
  const staleRemote = normalizeVerticals([
    { id: 'puja', enabled: true },
    { id: 'preorder', enabled: true },
    { id: 'send', enabled: true },
  ]);
  expect(appTileItems([tab('t-meat', 'meat')], staleRemote).map(item => item.id)).toEqual(['glo-now', 'meat']);
});

it('keeps tile size compact when fewer than four tiles are visible', () => {
  expect(appTileSize(402, 2)).toBe(appTileSize(402, 4));
  expect(appTileSize(402, 2)).toBeLessThan(100);
});

it('expands 2 visible tiles evenly across the full width at a sleek horizontal height', () => {
  const two = appTileDimensions(402, 2);
  expect(two.width).toBe(181);
  expect(two.width * 2 + APP_TILE.gap + APP_TILE.inset * 2).toBe(402);
  expect(two.height).toBe(WIDE_TILE_HEIGHT);
  expect(two.radius).toBe(WIDE_TILE_RADIUS);

  const four = appTileDimensions(360, 4);
  expect(four.width).toBe(four.height);
});

it('shows Puja, Pre order and Send as their own in-place views; Glo Now and Meat use Home tabs', () => {
  expect(['glo-now', 'meat', 'puja', 'preorder', 'send'].map(id => isTileView(id as never))).toEqual([false, false, true, true, true]);
});

it('lists each puja product once and drops unavailable ones', () => {
  const p = (id: string, isAvailable = true) => ({ id, isAvailable }) as never;
  expect(mergePujaResults([[p('a'), p('b')], undefined, [p('b'), p('c', false), p('d')]]).map((x: { id: string }) => x.id)).toEqual(['a', 'b', 'd']);
});

it('gives destination pages readable pale headers and picked tiles readable fills', () => {
  expect(headerForegroundFor(TILE_HEADER_TINTS.puja)).toBe('#101C10');
  expect(headerForegroundFor(TILE_HEADER_TINTS.send)).toBe('#101C10');
  expect(headerForegroundFor(TILE_HEADER_TINTS.preorder)).toBe('#101C10');
  for (const [id, [, deep]] of Object.entries(TILE_FILL)) {
    const expected = id === 'meat' ? '#101C10' : '#FFFFFF';
    expect(headerForegroundFor(deep)).toBe(expected);
  }
});
