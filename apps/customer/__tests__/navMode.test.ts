import { NAV_MODES, compactPillFrame, navModeFor } from '../src/components/BottomNavBar/navMode';

it('picks the bottom bar from the Home tile', () => {
  expect(navModeFor('glo-now', 'Home')).toBe('shop');
  expect(navModeFor('preorder', 'Home')).toBe('schedule');
  expect(navModeFor('send', 'Home')).toBe('send');
  expect(navModeFor('send', 'Categories')).toBe('shop');
});

it('gives each mode its own bar', () => {
  expect(NAV_MODES.shop).toMatchObject({ callToOrder: true, cart: true });
  expect(NAV_MODES.shop.tabs.map(tab => tab.label)).toEqual(['Home', 'Categories', 'Deal Zone', 'Orders']);
  expect(NAV_MODES.schedule.tabs.map(tab => tab.label)).toEqual(['Schedule', 'Bookings', 'Account']);
  expect(NAV_MODES.schedule).toMatchObject({ homeTab: 'schedule', callToOrder: false, cart: true });
  expect(NAV_MODES.send.tabs.map(tab => tab.label)).toEqual(['Home', 'My sends', 'Account']);
  expect(NAV_MODES.send).toMatchObject({ homeTab: 'send-home', callToOrder: false, cart: false });
});

it('sizes the Send pill to its tabs and centres it, never past the row', () => {
  expect(compactPillFrame(402, 3, 16)).toEqual({ left: 79, right: 79 }); // 3 x 76 + 16 = 244 wide
  expect(compactPillFrame(300, 3, 16)).toEqual({ left: 28, right: 28 }); // still fits a narrow phone
  expect(compactPillFrame(250, 3, 16)).toEqual({ left: 16, right: 16 }); // never past the row
});
