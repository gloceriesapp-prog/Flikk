import * as Location from 'expo-location';
import { useIsFocused } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { getDeviceLocationFix } from '../../../location/deviceLocation';
import { reverseGeocode } from '../../../location/geocoding';
import { useLocationStore, type DeliveryLocation } from '../../../store/useLocationStore';
import { nearbyStoresQuery } from '../nearby-stores/nearbyStoresQuery';
import { liveMove } from './liveCoverage';

// Keeps the not-served screen honest: it looks again when the screen opens and
// when the app comes back, both at the chosen spot (a shop may have opened) and
// at the live position (the person may have travelled).
export function useLiveCoverage() {
  const client = useQueryClient();
  const focused = useIsFocused();
  const [offer, setOffer] = useState<DeliveryLocation | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);

  const check = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    const pin = useLocationStore.getState().location;
    // Drop a slow GPS answer if another address was chosen meanwhile.
    const current = () => mounted.current && useLocationStore.getState().location === pin;
    try {
      // Never prompts: it only looks when precise location is already allowed.
      if (!(await hasPrecisePermission())) return;
      const fix = await getDeviceLocationFix({ fresh: true });
      const address = await reverseGeocode(fix);
      if (address.resolved === false || !address.addressLabel.trim()) throw new Error('unresolved');
      const live: DeliveryLocation = { latitude: fix.latitude, longitude: fix.longitude,
        addressLabel: address.addressLabel, city: address.city, source: 'device' };
      const served = (await client.fetchQuery(nearbyStoresQuery(live))).length > 0;
      if (!current()) return;
      const move = liveMove(pin, live, served, false);
      setOffer(move === 'offer' ? live : null);
      if (move === 'switch') await useLocationStore.getState().setLocation(live);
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
      setOffer(null);
      void check();
    };
    look();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') look(); });
    return () => listener.remove();
  }, [focused, check, client]);

  const acceptOffer = () => { if (offer) void useLocationStore.getState().setLocation(offer); };
  return { offer, acceptOffer };
}

async function hasPrecisePermission() {
  const permission = await Location.getForegroundPermissionsAsync();
  return permission.status === 'granted' && permission.android?.accuracy !== 'coarse'
    && permission.ios?.accuracy !== 'reduced' && await Location.hasServicesEnabledAsync();
}
