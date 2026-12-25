import * as Location from 'expo-location';
import { useIsFocused } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import { getDeviceLocationFix } from '../../../location/deviceLocation';
import { requestLocationPermission, reverseGeocode } from '../../../location/geocoding';
import { useLocationStore, type DeliveryLocation } from '../../../store/useLocationStore';
import { nearbyStoresQuery } from '../nearby-stores/nearbyStoresQuery';
import { liveMove } from './liveCoverage';

// Keeps the not-served screen honest: it looks again when the screen opens and
// when the app comes back, both at the chosen spot (a shop may have opened) and
// at the live position (the person may have travelled).
export function useLiveCoverage() {
  const client = useQueryClient();
  const focused = useIsFocused();
  const [locating, setLocating] = useState(false);
  const [offer, setOffer] = useState<DeliveryLocation | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);

  const check = useCallback(async (asked: boolean) => {
    if (busy.current) return;
    busy.current = true;
    if (asked) setLocating(true);
    const pin = useLocationStore.getState().location;
    // Drop a slow GPS answer if another address was chosen meanwhile.
    const current = () => mounted.current && useLocationStore.getState().location === pin;
    try {
      const allowed = asked ? await requestLocationPermission() : await hasPrecisePermission();
      if (!allowed) {
        if (asked) Alert.alert('Location is off', 'Allow location access so we can check where you are.',
          [{ text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => { void Linking.openSettings().catch(() => undefined); } }]);
        return;
      }
      const fix = await getDeviceLocationFix({ fresh: true });
      const address = await reverseGeocode(fix);
      if (address.resolved === false || !address.addressLabel.trim()) throw new Error('unresolved');
      const live: DeliveryLocation = { latitude: fix.latitude, longitude: fix.longitude,
        addressLabel: address.addressLabel, city: address.city, source: 'device' };
      const served = (await client.fetchQuery(nearbyStoresQuery(live))).length > 0;
      if (!current()) return;
      const move = liveMove(pin, live, served, asked);
      setOffer(move === 'offer' ? live : null);
      if (move === 'switch') await useLocationStore.getState().setLocation(live);
      if (asked && !served && mounted.current) Alert.alert('Not there yet either', 'No shop delivers to where you are right now.');
    } catch {
      if (asked && mounted.current) Alert.alert('Could not find you', 'Turn on GPS and try again, or choose your pin on the map.');
    } finally {
      busy.current = false;
      if (mounted.current) setLocating(false);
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
      setOffer(null);
      void check(false);
    };
    look();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') look(); });
    return () => listener.remove();
  }, [focused, check, client]);

  const acceptOffer = () => { if (offer) void useLocationStore.getState().setLocation(offer); };
  return { locating, offer, acceptOffer, useLiveLocation: () => void check(true) };
}

async function hasPrecisePermission() {
  const permission = await Location.getForegroundPermissionsAsync();
  return permission.status === 'granted' && permission.android?.accuracy !== 'coarse'
    && permission.ios?.accuracy !== 'reduced' && await Location.hasServicesEnabledAsync();
}
