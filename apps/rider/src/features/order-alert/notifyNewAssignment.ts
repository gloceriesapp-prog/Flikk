// OS notification for a brand-new order assigned to this rider (admin's
// manual assign-rider) — fired by useRiderOrdersStore's assignments poll
// while the rider is online, so it reaches a locked or backgrounded phone.
// Local (trigger: null), not a server push: it only reaches an app that is
// still running.
//
// Also registers the app's single global notification handler (this module
// loads at boot via the store), which shows foreground banners for these
// alerts AND admin fleet broadcasts (push-notifications/adminBroadcast.ts).

import * as Notifications from 'expo-notifications';
import type { RiderOrder } from '../../data/mockOrders';
import { parseAdminBroadcast } from '../push-notifications/adminBroadcast';

// Without this, a notification fired while the app is in the foreground
// (the common case — the rider has the app open on some tab when an order
// arrives) shows and plays nothing on some platform versions. This makes
// foreground notifications behave the same as backgrounded ones. Statically
// imported at boot (via useRiderOrdersStore), so it is the
// single global handler for every push this app receives — local order alerts
// AND admin fleet broadcasts (push-notifications/adminBroadcast.ts).
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    // An admin fleet broadcast (data.type === 'admin_message') carries no
    // in-app screen and no server feed row, so this foreground banner is its
    // ONLY in-app surface — present it exactly like a local order alert.
    // Recognised explicitly so a later change that silences order pushes in the
    // foreground
    // can't also swallow an ops broadcast. No prod cost: __DEV__ short-circuits.
    if (__DEV__ && parseAdminBroadcast(notification.request.content.data)) {
      console.log('[push] admin fleet broadcast received (foreground)');
    }
    return {
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    };
  },
});

let permissionRequested = false;

async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (permissionRequested) return false;
  permissionRequested = true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

export async function notifyNewAssignment(order: RiderOrder): Promise<void> {
  const granted = await ensurePermission();
  if (!granted) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'New order assigned',
      body: `${order.orderNumber} · ${order.storeName} · ₹${order.payout}`,
      sound: true,
    },
    trigger: null,
  });
}
