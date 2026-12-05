// "Map" = hand off to Google Maps for turn-by-turn, the way Blinkit/Swiggy/
// Uber riders navigate — not an in-app nav SDK (paid, native, heavy). The
// in-app DeliveryMapView stays for "am I close?" context; THIS is the actual
// directions. Free, no API key, no new dep — just a deep link. Which link per
// platform, and why, lives in navigationLinks.ts.

import { Alert, Linking, Platform } from 'react-native';
import type { Coordinates } from './riderLocation';
import { track } from '../analytics/track';
import { androidNavigationUrl, iosGoogleMapsUrl, webNavigationUrl } from './navigationLinks';

function isRealCoord(c: Coordinates | null | undefined): c is Coordinates {
  return (
    !!c &&
    Number.isFinite(c.latitude) &&
    Number.isFinite(c.longitude) &&
    !(c.latitude === 0 && c.longitude === 0) // {0,0} = null island = no pin on file
  );
}

export async function openNavigation(coords: Coordinates | null | undefined, label?: string): Promise<void> {
  if (!isRealCoord(coords)) {
    Alert.alert('No location for this stop', label ? `We don't have map coordinates for ${label} yet.` : 'No map coordinates on file.');
    return;
  }
  // No label in props: it can be the customer's name.
  track('navigation_opened');
  const web = webNavigationUrl(coords);

  if (Platform.OS === 'android') {
    await Linking.openURL(androidNavigationUrl(coords)).catch(() => Linking.openURL(web));
    return;
  }

  // iOS: the Google Maps app straight into navigation; openURL rejects when
  // the app isn't installed, so fall back to Google Maps in the browser —
  // never Apple Maps. (No canOpenURL: comgooglemapsurl isn't in
  // LSApplicationQueriesSchemes, and openURL doesn't need it to be.)
  await Linking.openURL(iosGoogleMapsUrl(coords)).catch(() => Linking.openURL(web));
}
