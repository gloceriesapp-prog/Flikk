import { DEFAULT_VERTICALS, isVerticalOpen, normalizeVerticals } from '../../../packages/home-content/verticals.js';
import { appTileItems } from '../src/screens/home/app-tiles/appTiles';
import { parseVerticalsResponse } from '../src/screens/home/app-tiles/useVerticals';
import { navConfigForVertical } from '../src/components/BottomNavBar/navMode';

const tab = (id: string, contentKey?: string) => ({ id, name: id, contentKey, tiles: [], banners: [] }) as never;

describe('unified vertical config', () => {
  it('draws the header cards in the order and names the backend config gives', () => {
    const custom = normalizeVerticals([
      { id: 'preorder', order: 0, label: 'Plan Ahead' },
      { id: 'glo-now', order: 1, label: 'Express Now' },
      { id: 'meat', order: 2, categories: { linkedContentKey: 'meat' } },
    ]);
    expect(custom.find(v => v.id === 'glo-now')?.label).toBe('Express Now');
    expect(appTileItems([tab('t-meat', 'meat')], custom).map(item => item.id)).toEqual(['preorder', 'glo-now', 'meat', 'puja', 'send']);
  });

  it('builds bottom navigation directly from vertical config on Home and shop off Home', () => {
    const custom = normalizeVerticals([
      {
        id: 'puja',
        nav: {
          mode: 'schedule',
          homeTab: 'puja-home',
          callToOrder: false,
          cart: true,
          tabs: [
            { id: 'puja-home', label: 'Flowers', icon: 'home' },
            { id: 'account', label: 'Account', icon: 'account' },
          ],
        },
      },
    ]);
    const pujaNav = navConfigForVertical('puja', 'Home', custom);
    expect(pujaNav.homeTab).toBe('puja-home');
    expect(pujaNav.callToOrder).toBe(false);
    expect(pujaNav.cart).toBe(true);
    expect(pujaNav.tabs.map(t => t.label)).toEqual(['Flowers', 'Account']);
    expect(pujaNav.tabs[0]?.icon).toBeDefined();

    const awayNav = navConfigForVertical('puja', 'Categories', custom);
    expect(awayNav.callToOrder).toBe(true);
    expect(awayNav.tabs.map(t => t.label)).toEqual(['Home', 'Categories', 'Deal Zone', 'Orders']);
  });

  it('falls back safely when backend returns malformed payload', () => {
    const parsed = parseVerticalsResponse({ verticals: 'bad-json', platformHours: { opensMinute: 900, closesMinute: 300 } });
    expect(parsed.verticals).toEqual(DEFAULT_VERTICALS);
    expect(parsed.platformHours).toEqual({ opensMinute: 360, closesMinute: 1350 });
  });

  it('checks per-vertical IST active hours and falls back to platform hours', () => {
    const platform = { opensMinute: 360, closesMinute: 1350 };
    const morningIst = Date.parse('2026-12-21T02:30:00Z'); // 08:00 IST
    const nightIst = Date.parse('2026-12-21T16:30:00Z'); // 22:00 IST
    expect(isVerticalOpen({ hours: { opensMinute: 360, closesMinute: 720 } }, platform, morningIst)).toBe(true);
    expect(isVerticalOpen({ hours: { opensMinute: 360, closesMinute: 720 } }, platform, nightIst)).toBe(false);
    expect(isVerticalOpen({ hours: null }, platform, nightIst)).toBe(true);
  });
});
