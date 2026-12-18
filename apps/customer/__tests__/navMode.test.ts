import { NAV_MODE_TABS, navModeFor, showsShoppingExtras } from '../src/components/BottomNavBar/navMode';

it('picks the bottom bar from the Home tile', () => {
  expect(navModeFor('glo-now', 'Home')).toBe('shop');
  expect(navModeFor('preorder', 'Home')).toBe('schedule');
  expect(navModeFor('send', 'Home')).toBe('send');
  expect(navModeFor('send', 'Categories')).toBe('shop');
});

it('gives Send only Home, My sends and Account, with no cart or Call to order', () => {
  expect(NAV_MODE_TABS.send.map(tab => tab.label)).toEqual(['Home', 'My sends', 'Account']);
  expect(showsShoppingExtras('send')).toBe(false);
  expect(showsShoppingExtras('shop')).toBe(true);
});
