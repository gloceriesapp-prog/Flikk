import { expect, it } from 'vitest';
import { buildTodayGrid, DEFAULT_CONFIG, EMPTY_STAT, readConfig, validateConfig } from '../../../packages/today-grid/index.js';
import { availability, GUEST, ist, NO_FESTIVAL, TUESDAY } from './fixtures.js';
const config = () => structuredClone(DEFAULT_CONFIG);
it('keeps legacy stock rules and validates the new display mode', () => {
  expect(readConfig({}).items['glo-bulk'].displayMode).toBe('automatic');
  expect(validateConfig({ items: { 'glo-bulk': { displayMode: 'manual' } } }).config.items['glo-bulk'].displayMode).toBe('manual');
  expect(validateConfig({ items: { 'glo-bulk': { displayMode: 'sometimes' } } }).errors).toContainEqual(expect.objectContaining({ path: 'items.glo-bulk.displayMode' }));
});
it('shows a scheduled manual bulk card with its artwork/page despite missing bulk stock', () => {
  const c = config(); const live = availability({ bulk: EMPTY_STAT });
  c.items['glo-bulk'].imageUrl = 'https://images.gloceries.com/bulk.webp';
  c.items['glo-bulk'].bannerUrl = 'https://images.gloceries.com/banner.webp';
  const run = () => buildTodayGrid({ now: ist(TUESDAY, '14:00'), user: GUEST, availability: live, config: c, festival: NO_FESTIVAL });
  expect(run().cards.some(card => card.id === 'glo-bulk')).toBe(false);
  c.items['glo-bulk'].displayMode = 'manual';
  expect(run().cards.find(card => card.id === 'glo-bulk')).toMatchObject({ imageUrl: c.items['glo-bulk'].imageUrl, bannerUrl: c.items['glo-bulk'].bannerUrl, tag: c.items['glo-bulk'].fallbackTag });
  expect(run().cards).toHaveLength(4);
  c.items['glo-bulk'].enabled = false;
  expect(run().cards.some(card => card.id === 'glo-bulk')).toBe(false);
});
it('shows manual hero artwork without inventing arrival time, price or MRP', () => {
  const c = config(); c.items['todays-catch'].displayMode = 'manual';
  c.items['todays-catch'].imageUrl = 'https://images.gloceries.com/catch.webp';
  const hero = buildTodayGrid({ now: ist(TUESDAY, '07:30'), user: GUEST, availability: availability({ fish: { ...EMPTY_STAT, arrivedMinute: null } }), config: c, festival: NO_FESTIVAL }).hero;
  expect(hero.id).toBe('todays-catch'); expect(hero.imageUrl).toBe(c.items['todays-catch'].imageUrl);
  expect(hero.tag).toBe(c.items['todays-catch'].fallbackTag); expect(hero.price).toBeUndefined();
  expect(hero.products).toBeUndefined();
});
it('does not insert a manual card outside its scheduled slot', () => {
  const c = config(); c.items['ice-cream'].displayMode = 'manual';
  const grid = buildTodayGrid({ now: ist(TUESDAY, '14:00'), user: GUEST, availability: availability(), config: c, festival: NO_FESTIVAL });
  expect(grid.cards.some(card => card.id === 'ice-cream')).toBe(false);
});
