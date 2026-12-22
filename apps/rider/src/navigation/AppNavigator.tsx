// Outer native-stack — the whole tab shell (TabNavigator, with its own fixed
// BottomNavBar) plus full-screen pages pushed on top with no tab bar (the
// Trip screen, documents, payouts, support). See types.ts's own note on why this replaced the earlier flat
// stack that rendered BottomNavBar per-screen.

import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { TabNavigator } from './TabNavigator';
import { TripScreen } from '../screens/trip/TripScreen';
import { RiderDocumentsScreen } from '../screens/profile/RiderDocumentsScreen';
import { PayoutHistoryScreen } from '../screens/payouts/PayoutHistoryScreen';
import { SupportScreen } from '../screens/support/SupportScreen';
import { SupportTicketScreen } from '../screens/support/SupportTicketScreen';
import { DeleteAccountScreen } from '../screens/profile/DeleteAccountScreen';
import { useAutoOnline } from '../hooks/useAutoOnline';
import type { AppStackParamList } from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

export function AppNavigator() {
  // Drives auto-online from the rider's saved working-hours schedule — mounted
  // once here so it runs for the whole authed session. Never auto-goes-offline,
  // never forces a permission prompt (see the hook's own note).
  useAutoOnline();

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="Tabs">
      <Stack.Screen name="Tabs" component={TabNavigator} />
      {/* gestureEnabled off: the slide button is a horizontal drag that
          fights iOS's edge-swipe-back, so the trip screen leaves only by its
          own back arrow. Same fix apps/partner's AppNavigator applies. */}
      <Stack.Screen name="Trip" component={TripScreen} options={{ presentation: 'card', gestureEnabled: false }} />
      <Stack.Screen name="RiderDocuments" component={RiderDocumentsScreen} options={{ presentation: 'card' }} />
      <Stack.Screen name="PayoutHistory" component={PayoutHistoryScreen} options={{ presentation: 'card' }} />
      <Stack.Screen name="Support" component={SupportScreen} options={{ presentation: 'card' }} />
      <Stack.Screen name="SupportTicket" component={SupportTicketScreen} options={{ presentation: 'card' }} />
      <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} options={{ presentation: 'card' }} />
    </Stack.Navigator>
  );
}
