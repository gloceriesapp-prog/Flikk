import * as Location from 'expo-location';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useLocationStore } from '../store/useLocationStore';
import { useAuthStore } from '../store/useAuthStore';
import { fetchAddresses } from '../api/addresses';
import { matchSavedAddress } from '../features/delivery-address/matchSavedAddress';
import { getDeviceLocationFix, isUsableDeviceFix } from './deviceLocation';
import { reverseGeocode } from './geocoding';
import { distanceMeters, filterFix, isUsableLocationFix, type RawFix, type FilteredFix } from './locationFilter';

// Device-mode browsing follows meaningful foreground movement. Manual delivery
// addresses stay fixed, and GPS jitter never churns catalogue requests.
const MIN_MOVE_METERS = 50;

export function useHomeLocationRefresh(enabled: boolean) {
  const hydrated = useLocationStore(s => s.isHydrated);
  const source = useLocationStore(s => s.location?.source);
  useEffect(() => {
    if (!enabled || !hydrated || source === 'manual') return;
    let active = true;
    let pending = false;
    let generation = 0;
    let retryOnResume = false;
    let subscription: Location.LocationSubscription | null = null;
    let watching = false;
    let queuedFix: RawFix | undefined;
    let latestFix: RawFix | undefined;
    let filteredFix: FilteredFix | null = null;
    const stopWatch = () => { subscription?.remove(); subscription = null; watching = false; };
    const startWatch = async () => {
      if (watching) return;
      watching = true;
      const ticket = generation;
      try {
        const next = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 15_000, distanceInterval: 25 },
          position => {
            if (!active || ticket !== generation || AppState.currentState !== 'active') return;
            const raw: RawFix = { latitude: position.coords.latitude, longitude: position.coords.longitude,
              accuracy: position.coords.accuracy, timestamp: position.timestamp, speed: position.coords.speed };
            if (!isUsableLocationFix(raw) || (latestFix && raw.timestamp <= latestFix.timestamp)) return;
            filteredFix = filterFix(filteredFix, raw);
            latestFix = filteredFix;
            void refresh(filteredFix);
          },
        );
        if (!active || ticket !== generation) next.remove();
        else subscription = next;
      } catch { if (ticket === generation) watching = false; }
    };
    const refresh = async (incoming?: RawFix) => {
      if (!active || AppState.currentState !== 'active') return;
      if (pending) { if (incoming) queuedFix = incoming; else retryOnResume = true; return; }
      const selected = useLocationStore.getState().location;
      if (!selected || selected.source === 'manual') return;
      const ticket = generation;
      const owner = useAuthStore.getState().sessionEpoch;
      // Identity fences discard GPS/geocoder results if the person chooses
      // another address, signs out, navigates away or backgrounds the app.
      const current = () => active && generation === ticket && AppState.currentState === 'active'
        && useLocationStore.getState().location === selected
        && useAuthStore.getState().sessionEpoch === owner;
      pending = true;
      try {
        // Old installs did not distinguish GPS from saved addresses. Protect
        // a matching saved delivery address before migrating an ambient pin.
        if (!selected.source && useAuthStore.getState().accessToken) {
          const addresses = await fetchAddresses();
          if (!current()) return;
          if (matchSavedAddress(addresses, selected)) {
            await useLocationStore.getState().setLocation({ ...selected, source: 'manual' });
            return;
          }
        }
        const permission = await Location.getForegroundPermissionsAsync();
        if (!current() || permission.status !== 'granted'
          || permission.android?.accuracy === 'coarse' || permission.ios?.accuracy === 'reduced'
          || !await Location.hasServicesEnabledAsync()) return;
        if (!current()) return;
        await startWatch();
        if (!current()) return;
        const fix = incoming ?? await getDeviceLocationFix({ fresh: true });
        if (!current() || !isUsableDeviceFix(fix)
          || distanceMeters(selected, fix) < Math.max(MIN_MOVE_METERS, fix.accuracy * 2)) return;
        const address = await reverseGeocode(fix);
        if (!current() || address.resolved === false || !address.addressLabel.trim()) return;
        // If the device moved again during reverse geocoding, process the newer
        // queued position instead of attaching an old place name to new GPS.
        if (latestFix && latestFix.timestamp > fix.timestamp && distanceMeters(latestFix, fix) > MIN_MOVE_METERS) return;
        await useLocationStore.getState().setLocation({ latitude: fix.latitude, longitude: fix.longitude,
          addressLabel: address.addressLabel, city: address.city, source: 'device' });
      } catch {
        // Denied permission, unavailable GPS/network, or persistence failure:
        // keep the last usable area; never substitute an invented coordinate.
      } finally {
        pending = false;
        const next = queuedFix; queuedFix = undefined;
        if (active && next) { retryOnResume = false; void refresh(next); }
        else if (retryOnResume) { retryOnResume = false; void refresh(); }
      }
    };
    void refresh();
    let previous = AppState.currentState;
    const listener = AppState.addEventListener('change', state => {
      const resumed = state === 'active' && previous !== 'active';
      previous = state;
      if (state !== 'active') { generation += 1; queuedFix = undefined; filteredFix = null; latestFix = undefined; stopWatch(); }
      if (resumed) void refresh();
    });
    return () => { active = false; stopWatch(); listener.remove(); };
  }, [enabled, hydrated, source]);
}
