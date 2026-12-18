import type { AppTileId } from '../../screens/home/app-tiles/appTiles';
import { BOTTOM_NAV_TABS, SCHEDULE_NAV_TABS, SEND_NAV_TABS, type NavTab } from './data';

// Which bottom bar Home shows. The Pre order and Send header tiles each get
// their own bar on Home; everything else is the normal shopping bar.
export type NavMode = 'shop' | 'schedule' | 'send';

export interface NavModeConfig {
  tabs: NavTab[];
  // The tab that is on while the mode's own page shows (shop: by route).
  homeTab?: string;
  // Call to order button beside the pill.
  callToOrder: boolean;
  // View cart bar above the pill.
  cart: boolean;
}

export const NAV_MODES: Record<NavMode, NavModeConfig> = {
  shop: { tabs: BOTTOM_NAV_TABS, callToOrder: true, cart: true },
  // Pre-order items go in the same cart, so it stays; ordering is planned, not by phone.
  schedule: { tabs: SCHEDULE_NAV_TABS, homeTab: 'schedule', callToOrder: false, cart: true },
  send: { tabs: SEND_NAV_TABS, homeTab: 'send-home', callToOrder: false, cart: false },
};

export function navModeFor(tile: AppTileId, routeName: string): NavMode {
  if (routeName !== 'Home') return 'shop';
  return tile === 'preorder' ? 'schedule' : tile === 'send' ? 'send' : 'shop';
}

// A bar without the Call to order button fits its tabs instead of filling
// the row: this much per tab, centred, never wider than the row.
export const PILL_TAB_WIDTH = 76;
export const PILL_PADDING = 8;
export function compactPillFrame(screenWidth: number, tabCount: number, inset: number) {
  const width = Math.min(screenWidth - inset * 2, tabCount * PILL_TAB_WIDTH + PILL_PADDING * 2);
  const side = (screenWidth - width) / 2;
  return { left: side, right: side };
}
