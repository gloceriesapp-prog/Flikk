// Bottom-bar buttons, in display order. Lucide icons (rider app only).
// Orders and Profile are registered tab routes without a button here — the
// bar hides itself on them (see BottomNavBar).

import { Bell, CalendarClock, House, Wallet, type LucideIcon } from 'lucide-react-native';
import type { AppTabParamList } from '../../navigation/types';

export interface NavTab {
  id: keyof AppTabParamList;
  label: string;
  icon: LucideIcon;
}

export const BOTTOM_NAV_TABS: NavTab[] = [
  { id: 'Home', label: 'Home', icon: House },
  { id: 'Earnings', label: 'Earnings', icon: Wallet },
  { id: 'Slots', label: 'Slots', icon: CalendarClock },
  { id: 'Updates', label: 'Updates', icon: Bell },
];
