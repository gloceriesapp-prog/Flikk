// Android "ring until answered" for new orders. The backend sends a data-only
// push (backend/src/notifications/merchantOrders.ts, type 'order_ring') to
// devices that registered with rings: true; orderRingTask.ts receives it even
// when the app is closed and calls ring(), which loops an alarm sound until
// the owner taps it (native code: plugins/withOrderRing.js).
//
//   push arrives       -> ring (lock screen shows "Open order" if allowed)
//   owner opens app    -> stopRinging(); the in-app new-order alert takes over
//   nobody answers     -> stops itself after RING_TIMEOUT_MS
//
// iOS and builds without the native module: nothing here runs, and the
// backend keeps sending them the normal notification.

import { NativeModules, Platform } from 'react-native';
import type { OrderRingPayload } from './orderRingPayload';

type OrderRingNative = {
  ring(orderId: string, title: string, body: string, timeoutMs: number): Promise<void>;
  cancelAll(): Promise<void>;
  canUseFullScreen(): Promise<boolean>;
  openFullScreenSettings(): Promise<void>;
};

const native: OrderRingNative | undefined = Platform.OS === 'android' ? NativeModules.OrderRing : undefined;

// Sent with the push token so the backend only sends data-only rings to
// builds that can play them.
export const orderRingSupported = !!native;

// ponytail: fixed at the default accept window (orderExpiry.ts, 10 min); the
// backend cancels unanswered orders then anyway. Pass the admin-set window in
// the push if it ever changes.
export const RING_TIMEOUT_MS = 10 * 60 * 1000;

export function startRinging(payload: OrderRingPayload): Promise<void> {
  return native ? native.ring(payload.orderId, payload.title, payload.body, RING_TIMEOUT_MS) : Promise.resolve();
}

export function stopRinging(): Promise<void> {
  return native ? native.cancelAll().catch(() => {}) : Promise.resolve();
}

export function canRingOnLockScreen(): Promise<boolean> {
  return native ? native.canUseFullScreen().catch(() => true) : Promise.resolve(true);
}

export function openLockScreenSettings(): Promise<void> {
  return native ? native.openFullScreenSettings() : Promise.resolve();
}
