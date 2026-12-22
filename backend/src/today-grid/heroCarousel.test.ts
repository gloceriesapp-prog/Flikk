import { expect, it } from 'vitest';
import { buildTodayGrid, DEFAULT_CONFIG, EMPTY_STAT, readConfig, validateConfig } from '../../../packages/today-grid/index.js';
import { availability, GUEST, ist, NO_FESTIVAL, TUESDAY } from './fixtures.js';

const ids = [1, 2, 3, 4].map(n => `00000000-0000-4000-8000-00000000000${n}`);
function setup() {
  const config = structuredClone(DEFAULT_CONFIG);
  const item = config.items['todays-catch'];
  item.heroContent = 'products';
  item.imageUrl = 'https://images.gloceries.com/static.webp';
  item.images = { mode: 'picked', productIds: [...ids], photos: Object.fromEntries(ids.map((id, i) => [id, `https://images.gloceries.com/${i}.webp`])), displayPrices: { [ids[0]!]: { price: 75, mrp: 120, storePrice: 65 } } };
  const live = availability({ fish: { ...EMPTY_STAT, arrivedMinute: null }, products: Object.fromEntries(ids.map(id => [id, { id, name: id, price: 90, mrp: 100, imageUrl: 'https://images.gloceries.com/catalogue.webp' }])) });
  const run = () => buildTodayGrid({ now: ist(TUESDAY, '07:30'), user: GUEST, availability: live, config, festival: NO_FESTIVAL }).hero;
  return { config, item, live, run };
}
it('renders custom slides with truthful catalogue prices while preserving stored legacy overrides', () => {
  const { config, live, run } = setup();
  expect(validateConfig(config).errors).toEqual([]);
  const hero = run();
  expect(hero.id).toBe('todays-catch'); expect(hero.imageUrl).toBeNull();
  expect(hero.products?.map(p => p.id)).toEqual(ids);
  expect(hero.products?.[0]).toMatchObject({ price: 90, mrp: 100, imageUrl: 'https://images.gloceries.com/0.webp' });
  expect(hero.products?.[1]).toMatchObject({ price: 90, mrp: 100 });
  expect(live.products[ids[0]!]?.price).toBe(90);
  expect(readConfig(config).items['todays-catch'].images).toEqual(config.items['todays-catch'].images);
});
it('retains static artwork when switching back and preserves legacy image priority', () => {
  const { item, run } = setup(); item.displayMode = 'manual'; item.heroContent = 'image';
  expect(run().imageUrl).toBe(item.imageUrl); expect(run().products).toBeUndefined();
  delete item.heroContent; expect(run().imageUrl).toBe(item.imageUrl);
});
it('skips unavailable products and missing custom images', () => {
  const { item, live, run } = setup(); delete live.products[ids[0]!];
  if (item.images.mode === 'picked') delete item.images.photos![ids[1]!];
  expect(run().products?.map(p => p.id)).toEqual(ids.slice(2));
});
it.each([-1, Number.NaN, Number.POSITIVE_INFINITY, 10000001, '50'])('rejects invalid display amount %s', price => {
  const { config, item } = setup();
  if (item.images.mode === 'picked') item.images.displayPrices![ids[0]!]!.price = price as number;
  expect(validateConfig(config).errors.some(e => e.path === 'items.todays-catch.images')).toBe(true);
});
it('rejects missing artwork, too many slides, invalid MRP and carousel mode on small cards', () => {
  const { config, item } = setup();
  if (item.images.mode !== 'picked') throw new Error('expected picked');
  item.images.productIds.push('00000000-0000-4000-8000-000000000005');
  item.images.displayPrices![ids[0]!]!.mrp = 50;
  expect(validateConfig(config).errors.length).toBeGreaterThanOrEqual(2);
  item.images = { mode: 'picked', productIds: [] };
  expect(validateConfig(config).errors.length).toBeGreaterThan(0);
  item.images = { mode: 'picked', productIds: [ids[0]!] };
  expect(validateConfig(config).errors.length).toBeGreaterThan(0);
  config.items['glo-bulk'].heroContent = 'products';
  expect(validateConfig(config).errors.some(e => e.path === 'items.glo-bulk.heroContent')).toBe(true);
});
