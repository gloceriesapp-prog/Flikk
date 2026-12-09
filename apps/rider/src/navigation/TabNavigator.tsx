// The real fixed tab bar — see types.ts's own note on why this replaced
// the flat-stack-with-per-screen-navbar architecture. Custom tabBar prop
// renders BottomNavBar, driven by bottom-tabs' own state. Bar buttons come
// from BottomNavBar/tabs.ts; Orders and Profile stay registered with no button.

import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { HomeScreen } from '../screens/home/HomeScreen';
import { EarningsScreen } from '../screens/earnings/EarningsScreen';
import { SlotsScreen } from '../screens/slots/SlotsScreen';
import { UpdatesScreen } from '../screens/updates/UpdatesScreen';
import { OrdersScreen } from '../screens/orders/OrdersScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';
import { BottomNavBar } from '../components/BottomNavBar/BottomNavBar';
import type { AppTabParamList } from './types';

const Tab = createBottomTabNavigator<AppTabParamList>();

export function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <BottomNavBar {...props} />}
      initialRouteName="Home"
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Earnings" component={EarningsScreen} />
      <Tab.Screen name="Slots" component={SlotsScreen} />
      <Tab.Screen name="Updates" component={UpdatesScreen} />
      <Tab.Screen name="Orders" component={OrdersScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
