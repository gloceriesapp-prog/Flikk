// Shopping destinations shared by the iOS and Android bottom navigation.

import { GridViewIcon, Home01Icon, Calendar03Icon, FlashIcon, PackageIcon, UserCircleIcon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react-native';

export interface NavTab {
  id: string;
  label: string;
  icon: IconSvgElement;
}

export const BOTTOM_NAV_TABS: NavTab[] = [
  { id: 'home', label: 'Home', icon: Home01Icon },
  { id: 'categories', label: 'Categories', icon: GridViewIcon },
  { id: 'pre-order', label: 'Pre-order', icon: Calendar03Icon },
  // Store is hidden from the bar for now; the Store screen stays reachable
  // from Home. Re-add: { id: 'store', label: 'Store', icon: Store01Icon },
];

// Pre-order (scheduled) mode on Home: back to quick Glo Now, the schedule
// page itself, and categories.
export const SCHEDULE_NAV_TABS: NavTab[] = [
  { id: 'glo-now', label: 'Glo Now', icon: FlashIcon },
  { id: 'schedule', label: 'Schedule', icon: Calendar03Icon },
  { id: 'categories', label: 'Categories', icon: GridViewIcon },
];

// Send (pick & drop) mode on Home: its own small bar, no cart.
export const SEND_NAV_TABS: NavTab[] = [
  { id: 'send-home', label: 'Home', icon: Home01Icon },
  { id: 'my-sends', label: 'My sends', icon: PackageIcon },
  { id: 'account', label: 'Account', icon: UserCircleIcon },
];
