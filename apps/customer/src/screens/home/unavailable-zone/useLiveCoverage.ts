import * as Location from 'expo-location';
import { useIsFocused } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { getDeviceLocationFix } from '../../../location/deviceLocation';
import { requestLocationPermission, reverseGeocode } from '../../../location/geocoding';
import { useLocationStore, type DeliveryLocation } from '../../../store/useLocationStore';
import { nearbyStoresQuery } from '../nearby-stores/nearbyStoresQuery';
import { liveMove } from './liveCoverage';

/** What stops us reading the position: not asked yet, blocked or approximate, or GPS switched off. */
export type LocationNeed = 'ask' | 'settings' | 'gps';

export async function readLocationNeed(): Promise<LocationNeed | null> {
  const permission = await Location.getForegroundPermissionsAsync();
  if (permission.status !== 'granted') return permission.canAskAgain ? 'ask' : 'settings';
  if (permission.android?.accuracy === 'coarse' || permission.ios?.accuracy === 'reduced') return 'settings';
  return (await Location.hasServicesEnabledAsync()) ? null : 'gps';
}

// Keeps the not-served screen honest: it looks again when the screen opens and
// when the app comes back, both at the chosen spot (a shop may have opened) and
// at the live position (the person may have travelled).
export function useLiveCoverage() {
  const client = useQueryClient();
  const focused = useIsFocused();
  // A device pin is already followed by useHomeLocationRefresh; only a chosen
  // (saved or searched) address needs watching from here.
  const chosenPin = useLocationStore(s => s.location?.source !== 'device');
  const [need, setNeed] = useState<LocationNeed | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);

  // `asked`: the person just enabled location here, so move to where they are.
  const check = useCallback(async (asked = false) => {
    if (busy.current) return;
    busy.current = true;
    const pin = useLocationStore.getState().location;
    // Drop a slow GPS answer if another address was chosen meanwhile.
    const current = () => mounted.current && useLocationStore.getState().location === pin;
    try {
      // Never prompts by itself; the screen shows its own popup for `need`.
      const missing = await readLocationNeed();
      if (mounted.current) setNeed(missing);
      if (missing) return;
      const fix = await getDeviceLocationFix({ fresh: true });
      const address = await reverseGeocode(fix);
      if (address.resolved === false || !address.addressLabel.trim()) throw new Error('unresolved');
      const live: DeliveryLocation = { latitude: fix.latitude, longitude: fix.longitude,
        addressLabel: address.addressLabel, city: address.city, source: 'device' };
      const served = (await client.fetchQuery(nearbyStoresQuery(live))).length > 0;
      if (!current()) return;
      if (liveMove(pin, live, served, asked) === 'switch') await useLocationStore.getState().setLocation(live);
    } catch {
      // A missing GPS fix just means there is nothing to offer.
    } finally {
      busy.current = false;
    }
  }, [client]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!focused) return;
    const look = () => {
      const pin = useLocationStore.getState().location;
      if (pin) void client.invalidateQueries({ queryKey: nearbyStoresQuery(pin).queryKey });
      void check();
    };
    look();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') look(); });
    return () => listener.remove();
  }, [focused, check, client]);

  // Keep looking while the person travels, so the app opens by itself on arrival.
  useEffect(() => {
    if (!focused || !chosenPin || need) return;
    let active = true;
    let subscription: Location.LocationSubscription | null = null;
    void Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, timeInterval: 15_000, distanceInterval: 50 },
      () => { if (active && AppState.currentState === 'active') void check(); },
    ).then(next => { if (active) subscription = next; else next.remove(); })
      .catch(() => { /* GPS unavailable: the check on reopening still runs. */ });
    return () => { active = false; subscription?.remove(); };
  }, [focused, chosenPin, need, check]);

  const enable = useCallback(async () => {
    try {
      if (need === 'ask') {
        if (!(await requestLocationPermission())) { setNeed(await readLocationNeed()); return; }
      } else if (need === 'gps' && Platform.OS === 'android') {
        await Location.enableNetworkProviderAsync(); // Android's own "turn on location" dialog
      } else {
        await Linking.openSettings(); // coming back re-checks
        return;
      }
      await check(true);
    } catch {
      // Declined in the system dialog: the link under the address stays.
    }
  }, [need, check]);

  return { need, enable };
}
