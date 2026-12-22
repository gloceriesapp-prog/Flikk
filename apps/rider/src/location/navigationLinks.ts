// Google Maps deep links for the rider's "Map" buttons — pure, so the URL
// rules are checkable without a device (navigationLinks.selfcheck.ts).
//
// Blinkit-style hand-off: open Google Maps (never Apple Maps) straight into
// turn-by-turn navigation from the rider's current position to one stop —
// no route preview, no "Start" tap — in two-wheeler mode.
//   Android: google.navigation: starts navigation immediately; mode=l is
//            two-wheeler.
//   iOS:     comgooglemapsurl:// hands the Google Maps app a Maps URL with
//            dir_action=navigate, which starts navigation (the plain
//            comgooglemaps://?daddr= scheme only opens a route preview).
//   Both:    the same https Maps URL as the fallback — Google Maps in the
//            browser when the app is missing.
// No origin anywhere: Maps uses the live position, which is what lets
// dir_action=navigate go straight to navigation.

export interface LatLng {
  latitude: number;
  longitude: number;
}

const point = ({ latitude, longitude }: LatLng) => `${latitude},${longitude}`;

const mapsNavigatePath = (to: LatLng) =>
  `www.google.com/maps/dir/?api=1&destination=${point(to)}&travelmode=two-wheeler&dir_action=navigate`;

export const androidNavigationUrl = (to: LatLng) => `google.navigation:q=${point(to)}&mode=l`;

export const iosGoogleMapsUrl = (to: LatLng) => `comgooglemapsurl://${mapsNavigatePath(to)}`;

export const webNavigationUrl = (to: LatLng) => `https://${mapsNavigatePath(to)}`;
