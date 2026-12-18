import type { AppTileId } from '../../screens/home/app-tiles/appTiles';
import { BOTTOM_NAV_TABS, SCHEDULE_NAV_TABS, SEND_NAV_TABS, type NavTab } from './data';

// Which bottom bar Home shows. The Pre order and Send header tiles each get
// their own bar on Home; everything else is the normal shopping bar.
export type NavMode = 'shop' | 'schedule' | 'send';

export function navModeFor(tile: AppTileId, routeName: string): NavMode {
  if (routeName !== 'Home') return 'shop';
  return tile === 'preorder' ? 'schedule' : tile === 'send' ? 'send' : 'shop';
}

export const NAV_MODE_TABS: Record<NavMode, NavTab[]> = { shop: BOTTOM_NAV_TABS, schedule: SCHEDULE_NAV_TABS, send: SEND_NAV_TABS };
// The tab that is on while the mode's own page shows.
export const NAV_MODE_HOME: Record<Exclude<NavMode, 'shop'>, string> = { schedule: 'schedule', send: 'send-home' };
// Send has no cart and no Call to order button.
export const showsShoppingExtras = (mode: NavMode) => mode !== 'send';
