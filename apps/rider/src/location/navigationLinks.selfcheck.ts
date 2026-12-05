import assert from 'node:assert/strict';
import { androidNavigationUrl, iosGoogleMapsUrl, webNavigationUrl } from './navigationLinks';

const stop = { latitude: 13.2196, longitude: 74.7498 };

// Android: straight into turn-by-turn, two-wheeler.
assert.equal(androidNavigationUrl(stop), 'google.navigation:q=13.2196,74.7498&mode=l');
// iOS Google Maps app: starts navigation directly (no route preview / Start).
assert.equal(
  iosGoogleMapsUrl(stop),
  'comgooglemapsurl://www.google.com/maps/dir/?api=1&destination=13.2196,74.7498&travelmode=two-wheeler&dir_action=navigate',
);
// Fallback: Google Maps (app or browser), never Apple Maps, navigation started.
const web = webNavigationUrl(stop);
assert.ok(web.startsWith('https://www.google.com/maps/dir/?api=1&'));
assert.ok(web.includes('destination=13.2196,74.7498'));
assert.ok(web.includes('travelmode=two-wheeler'));
assert.ok(web.includes('dir_action=navigate'));
assert.ok(!web.includes('origin='), 'origin omitted so Maps uses the current location');

console.log('navigationLinks selfcheck passed');
