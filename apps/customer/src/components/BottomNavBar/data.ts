// Shopping destinations shared by the iOS and Android bottom navigation.

import { GridViewIcon, Home01Icon, Calendar03Icon, Store01Icon } from '@hugeicons/core-free-icons';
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
  { id: 'store', label: 'Store', icon: Store01Icon },
];
