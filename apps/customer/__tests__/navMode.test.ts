import { NAV_MODE_TABS, compactPillFrame, navModeFor, showsShoppingExtras } from '../src/components/BottomNavBar/navMode';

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

it('sizes the Send pill to its tabs and centres it, never past the row', () => {
  expect(compactPillFrame(402, 3, 16)).toEqual({ left: 45, right: 45 }); // 3 x 96 + 24 = 312 wide
  expect(compactPillFrame(300, 3, 16)).toEqual({ left: 16, right: 16 }); // narrow phone: row width
});
