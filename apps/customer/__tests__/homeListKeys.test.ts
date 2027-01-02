import { homeListKeys } from '../../../packages/home-content/homeBlocks.js';
import { applyPageOrder, cardRowBlockId } from '../../../packages/home-content/pageLayout.js';
import { placeBanners } from '../src/screens/home/sliding-banners/placeBanners';

const card = { title: 'A' };
const row = (id: string, extra: object = {}) => ({ id, enabled: true, screen: 'all', placement: 'namma-brands', cards: [card], ...extra });
const list = (rows: ReturnType<typeof row>[], order: string[] = []) => homeListKeys({ sectionKeys: ['trending', 'brand-footer'], wavePlacement: null, rows, order });

it('lists the built-in card rows in place until admin saves its own', () => {
  const keys = list([]);
  expect(keys[1]).toBe(cardRowBlockId('story-cards'));
  expect(keys[keys.indexOf('namma-brands') + 1]).toBe(cardRowBlockId('shop-categories'));
  const own = list([row('mine'), row('framed', { frame: true, placement: 'welcome-gifts' })]);
  expect(own).not.toContain(cardRowBlockId('shop-categories'));
  expect(own).not.toContain(cardRowBlockId('story-cards'));
  expect(own[own.indexOf('namma-brands') + 1]).toBe(cardRowBlockId('mine'));
});

it('leaves out switched-off and other-tab rows', () => {
  const keys = list([row('off', { enabled: false }), row('meat', { screen: 'meat' })]);
  expect(keys).not.toContain(cardRowBlockId('off'));
  expect(keys).not.toContain(cardRowBlockId('meat'));
});

it('follows the saved order exactly like the app, with the footer last', () => {
  const order = ['trending', 'welcome-gifts'];
  const app = applyPageOrder(placeBanners(list([]).filter(key => !key.startsWith('sliding-banners-')).map(key => ({ key })), [], () => ({ key: '' })), { order, hidden: [] }).map(item => item.key);
  const admin = list([], order);
  expect(admin.filter(key => !key.startsWith('sliding-banners-'))).toEqual(app);
  expect(admin[0]).toBe('trending');
  expect(admin.at(-1)).toBe('brand-footer');
});
