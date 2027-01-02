import { APP_TILE, appTileDimensions, appTileItems, appTileSize, isTileView, TILE_FILL } from '../src/screens/home/app-tiles/appTiles';
import { mergePujaResults } from '../src/screens/home/app-tiles/views/puja/usePujaProducts';

import { TILE_HEADER_TINTS, headerForegroundFor } from '../src/screens/home/header-theme/homeHeaderPalette';

const tab = (id: string, contentKey?: string) => ({ id, name: id, contentKey, tiles: [], banners: [] }) as never;

it.each([320, 360, 402, 430])('shows four complete cards and part of the fifth at %s dp', width => {
  const size = appTileSize(width, 5);
  const fifthStart = APP_TILE.inset + 4 * (size + APP_TILE.gap);
  expect(fifthStart).toBeLessThan(width);
  expect(width - fifthStart).toBeGreaterThan(0);
  expect(width - fifthStart).toBeLessThan(size * 0.5);
  const fourthEnd = APP_TILE.inset + 4 * size + 3 * APP_TILE.gap;
  expect(fourthEnd).toBeLessThan(width);
});

it('matches the measured Noon card on a 360 dp phone', () => {
  expect(appTileDimensions(360, 5)).toEqual({ width: 72, height: 72, radius: 20 });
});

it('fits all cards without clipping when Meat is unavailable and only four tiles remain', () => {
  const width = 360, size = appTileSize(width, 4);
  expect(2 * APP_TILE.inset + 4 * size + 3 * APP_TILE.gap).toBeLessThanOrEqual(width);
});

it('shows all five cards in order once the Meat tab exists', () => {
  expect(appTileItems([tab('t-fresh', 'fresh'), tab('t-meat', 'meat')]).map(item => item.id)).toEqual(['glo-now', 'meat', 'puja', 'preorder', 'send']);
  expect(appTileItems([tab('t-fresh', 'fresh')]).map(item => item.id)).toEqual(['glo-now', 'puja', 'preorder', 'send']);
});

it('keeps tile size compact when fewer than four tiles are visible', () => {
  expect(appTileSize(402, 2)).toBe(appTileSize(402, 4));
  expect(appTileSize(402, 2)).toBeLessThan(100);
});

it('spreads 2 visible tiles across the full width at the standard card height', () => {
  const two = appTileDimensions(402, 2);
  expect(two.width).toBe(181);
  expect(two.width * 2 + APP_TILE.gap + APP_TILE.inset * 2).toBe(402);
  expect(two.height).toBe(APP_TILE.size);

  const four = appTileDimensions(360, 4);
  expect(four.height).toBe(four.width);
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
