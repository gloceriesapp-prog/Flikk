import { useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { notificationPermission, registerNotifications } from './native';

export const HOME_NOTIFICATION_PROMPT_KEY = 'gloceries:notifications-prompted:v1';

// Asks for notification permission once when the shopper first reaches Home.
// Users who already answered or declined are never re-prompted automatically.
export function useHomeNotificationPrompt(enabled: boolean): void {
  const started = useRef(false);

  useEffect(() => {
    if (!enabled || started.current) return;
    started.current = true;
    void (async () => {
      try {
        const prompted = await AsyncStorage.getItem(HOME_NOTIFICATION_PROMPT_KEY);
        if (prompted === '1') return;
        const status = await notificationPermission();
        if (status === 'unsupported') return;
        await AsyncStorage.setItem(HOME_NOTIFICATION_PROMPT_KEY, '1');
        if (status !== 'undetermined') return;
        await registerNotifications(true);
      } catch {
        // Notification setup must never block browsing on Home.
      }
    })();
  }, [enabled]);
}
