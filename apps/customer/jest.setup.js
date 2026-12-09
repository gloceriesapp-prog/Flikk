/* global jest */
// Native-module mocks for the smoke/auth tests — no device, no network.
jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    __store: store,
    getItemAsync: jest.fn(async key => (store.has(key) ? store.get(key) : null)),
    setItemAsync: jest.fn(async (key, value) => { store.set(key, value); }),
    deleteItemAsync: jest.fn(async key => { store.delete(key); }),
  };
});
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@sentry/react-native', () => ({ init: jest.fn(), wrap: c => c, captureException: jest.fn(), captureMessage: jest.fn(), TimeToFullDisplay: () => null, reactNavigationIntegration: () => ({ name: 'ReactNavigation', setupOnce: jest.fn(), registerNavigationContainer: jest.fn() }) }));
jest.mock('react-native-razorpay', () => ({ __esModule: true, default: { open: jest.fn() } }), { virtual: true });
jest.mock('react-native-maps', () => {
  const { View } = require('react-native');
  const Stub = props => require('react').createElement(View, props);
  return { __esModule: true, default: Stub, Marker: Stub, Circle: Stub, Polyline: Stub, PROVIDER_GOOGLE: 'google', PROVIDER_DEFAULT: null };
});
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getForegroundPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getCurrentPositionAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(async () => null),
  reverseGeocodeAsync: jest.fn(async () => []),
  watchPositionAsync: jest.fn(async () => ({ remove: jest.fn() })),
  enableNetworkProviderAsync: jest.fn(async () => {}),
  Accuracy: { Balanced: 3, High: 4, BestForNavigation: 6 },
}));
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'undetermined' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'denied' })),
  getExpoPushTokenAsync: jest.fn(),
  setNotificationChannelAsync: jest.fn(),
  addNotificationReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
}));
jest.mock('react-native-keyboard-controller', () => require('react-native-keyboard-controller/jest'));
jest.mock('expo-font', () => ({ useFonts: () => [true, null], loadAsync: jest.fn(async () => {}), isLoaded: () => true }));
// NetInfo's real module starts an async internet-reachability probe on
// addEventListener; under jest's fake timers that probe fires with no native
// backend and throws. Stub it to a stable "online" source — the app only reads
// isConnected/isInternetReachable (src/network/online.ts).
jest.mock('@react-native-community/netinfo', () => {
  const state = { isConnected: true, isInternetReachable: true };
  const api = {
    addEventListener: jest.fn(() => jest.fn()),
    fetch: jest.fn(async () => state),
    configure: jest.fn(),
  };
  return { __esModule: true, default: api, ...api };
});
global.fetch = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({}), text: async () => '' }));
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  // Reanimated's shipped mock omits this device hook. Expose a controllable
  // default so loader tests can exercise the real Reduce Motion branch.
  useReducedMotion: jest.fn(() => false),
}));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// OTA lifecycle is exercised through a download-only adapter in dedicated tests.
jest.mock('expo-updates', () => ({
  isEnabled: false, updateId: null, runtimeVersion: null, channel: null,
  isEmbeddedLaunch: true, isEmergencyLaunch: false,
  checkForUpdateAsync: jest.fn(async () => ({ isAvailable: false })),
  fetchUpdateAsync: jest.fn(async () => ({ isNew: false })),
}));
