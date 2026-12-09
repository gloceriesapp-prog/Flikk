// App-side half of the ring: stop it whenever the app is in front (the owner
// is looking; the in-app alert takes over), and once ask to allow the full-
// screen "Open order" on the lock screen, which Android 14+ turns off by
// default for most apps. Without it the phone still rings, as a heads-up.

import { useEffect } from 'react';
import { Alert, AppState } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { canRingOnLockScreen, openLockScreenSettings, orderRingSupported, stopRinging } from './orderRing';

const ASKED_KEY = 'order_ring_lock_screen_asked';

export function useOrderRing(enabled: boolean): void {
  useEffect(() => {
    if (!orderRingSupported) return;
    void stopRinging();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void stopRinging(); });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!enabled || !orderRingSupported) return;
    void (async () => {
      if (await canRingOnLockScreen()) return;
      const asked = await SecureStore.getItemAsync(ASKED_KEY).catch(() => null);
      if (asked) return;
      await SecureStore.setItemAsync(ASKED_KEY, '1').catch(() => {});
      Alert.alert(
        'Show new orders on the lock screen',
        'Allow full screen notifications so a new order rings and opens over the lock screen, like a phone call.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Allow', onPress: () => { void openLockScreenSettings().catch(() => {}); } },
        ],
      );
    })();
  }, [enabled]);
}
