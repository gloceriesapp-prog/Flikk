// Shopping destinations shared by the iOS and Android bottom navigation.

import { GridViewIcon, Home01Icon, Calendar03Icon, PackageIcon, Task01Icon, UserCircleIcon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react-native';

export interface NavTab {
  id: string;
  label: string;
  icon?: IconSvgElement; // Custom SVG tabs resolve their icon in BottomNavBarItem.
}

export const ORDERS_NAV_TAB: NavTab = { id: 'orders', label: 'Orders' };

export const BOTTOM_NAV_TABS: NavTab[] = [
  { id: 'home', label: 'Home', icon: Home01Icon },
  { id: 'categories', label: 'Categories', icon: GridViewIcon },
  { id: 'deal-zone', label: 'Deal Zone' },
  ORDERS_NAV_TAB,
  // Pre-order is its own mode now (the Pre order tile on Home, with its own
  // bar), so the shopping bar no longer links to it.
  // Store is hidden from the bar for now; the Store screen stays reachable
  // from Home. Re-add: { id: 'store', label: 'Store', icon: Store01Icon },
];

// Pre-order (scheduled) mode on Home: its own small bar.
export const SCHEDULE_NAV_TABS: NavTab[] = [
  { id: 'schedule', label: 'Schedule', icon: Calendar03Icon },
  { id: 'bookings', label: 'Bookings', icon: Task01Icon },
  { id: 'account', label: 'Account', icon: UserCircleIcon },
];

// Send (pick & drop) mode on Home: its own small bar, no cart.
export const SEND_NAV_TABS: NavTab[] = [
  { id: 'send-home', label: 'Home', icon: Home01Icon },
  { id: 'my-sends', label: 'My sends', icon: PackageIcon },
  { id: 'account', label: 'Account', icon: UserCircleIcon },
];
