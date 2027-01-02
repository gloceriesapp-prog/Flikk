import fs from 'node:fs';
import path from 'node:path';
import { FIXED_HOME_BLOCKS, RENDERED_SECTION_KEYS, homeBlockOrder, isHomeBlockHidden } from '../../../packages/home-content/homeBlocks.js';

it('puts fixed blocks first, then admin sections in saved order', () => {
  const order = homeBlockOrder({ sectionKeys: ['quick-categories', 'trending', 'namma-brands', 'preorders', 'festival-greeting'] });
  expect(order).toEqual([...FIXED_HOME_BLOCKS, 'trending', 'preorders']);
});

it('places the wave banner after its block, or after the first one when that block is missing', () => {
  expect(homeBlockOrder({ sectionKeys: [], wavePlacement: 'deals-showcase' }).indexOf('wave-banner')).toBe(FIXED_HOME_BLOCKS.indexOf('deals-showcase') + 1);
  expect(homeBlockOrder({ sectionKeys: [], wavePlacement: 'gone' })[1]).toBe('wave-banner');
});

it('hides a block only when its row says off', () => {
  expect(isHomeBlockHidden(undefined, 'buy-again')).toBe(false);
  expect(isHomeBlockHidden([{ key: 'buy-again', enabled: true }], 'buy-again')).toBe(false);
  expect(isHomeBlockHidden([{ key: 'buy-again', enabled: false }], 'buy-again')).toBe(true);
});

it('lists exactly the sections the app can draw', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/screens/home/sections/AllTabSections.tsx'), 'utf8');
  const registry = source.slice(source.indexOf('const SECTION_REGISTRY'), source.indexOf('// Stable empty feed'));
  const keys = [...registry.matchAll(/^ {2}'([a-z-]+)':/gm)].map((match) => match[1]);
  // Both of these have a fixed place or live in the header, not in admin's order.
  expect(keys.filter((key) => key !== 'quick-categories' && key !== 'category-sections').sort()).toEqual([...RENDERED_SECTION_KEYS].sort());
});
