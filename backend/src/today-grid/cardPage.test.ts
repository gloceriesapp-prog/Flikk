import { expect, it } from 'vitest';
import { cardPageErrors, defaultCardPage, readCardPage, selectCardPageProducts, readConfig, validateConfig } from '../../../packages/today-grid/index.js';
import { configDiff, stampEditedItems } from '../../../apps/admin/src/lib/home/todayGrid';
const a = 'a0000000-0000-4000-8000-000000000001';
const b = 'b0000000-0000-4000-8000-000000000002';
it('round-trips ordered page sections through validation, version diffs and stamped drafts', () => {
  const page = defaultCardPage();
  page.title = 'Tea time'; page.subtitle = 'Pick your favourites';
  page.sections = [
    { ...page.sections[0], id: 'story', kind: 'text', body: 'Made for your afternoon.' },
    { ...page.sections[0], id: 'picks', layout: 'horizontal', productIds: [b, a] },
    { ...page.sections[0], id: 'poster', kind: 'banner', imageUrl: 'https://images.gloceries.com/poster.webp', enabled: false },
  ];
  const before = readConfig({});
  const result = validateConfig({ items: { 'tea-coffee': { page } } });
  expect(result.errors).toEqual([]);
  expect(result.config.items['tea-coffee'].page).toEqual(page);
  expect(readConfig(result.config).items['tea-coffee'].page).toEqual(page);
  const stamped = stampEditedItems(before, result.config, 'admin@example.com', '2026-12-02T00:00:00Z');
  expect(stamped.items['tea-coffee'].page).toEqual(page);
  expect(configDiff(before, stamped).some(change => change.path.startsWith('items.tea-coffee.page'))).toBe(true);
});
it('rejects unsafe images, invalid products, duplicates, oversized pages and empty enabled pages', () => {
  const page = defaultCardPage();
  expect(cardPageErrors({ ...page, sections: [] })).not.toEqual([]);
  expect(cardPageErrors({ ...page, sections: Array.from({ length: 9 }, () => page.sections[0]) })).not.toEqual([]);
  for (const patch of [{ kind: 'banner', imageUrl: 'http://unsafe/image' }, { productIds: ['not-a-product'] }, { productIds: [a, a] }, { backgroundColor: 'red' }, { kind: 'script' }, { body: 'x'.repeat(2001) }])
    expect(cardPageErrors({ ...page, sections: [{ ...page.sections[0], ...patch }] })).not.toEqual([]);
  expect(cardPageErrors({ ...page, sections: [page.sections[0], page.sections[0]] })).not.toEqual([]);
  expect(readCardPage(null)).toBeNull();
  expect(readConfig({}).items['tea-coffee'].page).toBeUndefined();
});
it('preserves curated order, filters categories and omits products outside the eligible response', () => {
  const page = defaultCardPage(); const section = page.sections[0];
  const main = [{ id: a, category: 'Tea' }]; const all = [...main, { id: b, category: 'Coffee' }];
  expect(selectCardPageProducts(section, main, all)).toEqual(main);
  expect(selectCardPageProducts({ ...section, productIds: [b, 'missing', a] }, main, all).map(product => product.id)).toEqual([b, a]);
  expect(selectCardPageProducts({ ...section, productIds: [b, a], categories: ['Tea'] }, main, all)).toEqual(main);
});
