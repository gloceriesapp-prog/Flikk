// Runs for every push, including with the app closed (expo-task-manager
// boots the JS bundle headless). Imported from index.ts so the task is
// defined before anything else, as expo-notifications requires.

import { AppState } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { orderRingSupported, startRinging } from './orderRing';
import { parseOrderRing } from './orderRingPayload';

const ORDER_RING_TASK = 'order-ring';

TaskManager.defineTask<Notifications.NotificationTaskPayload>(ORDER_RING_TASK, async ({ data }) => {
  // Taps on a notification arrive here too; only new incoming pushes ring.
  if (!data || 'actionIdentifier' in data) return;
  const payload = parseOrderRing(data.data?.dataString);
  // Open app: the in-app new-order alert already rings and shows the order.
  if (!payload || AppState.currentState === 'active') return;
  await startRinging(payload).catch(() => {});
});

if (orderRingSupported) void Notifications.registerTaskAsync(ORDER_RING_TASK).catch(() => {});
