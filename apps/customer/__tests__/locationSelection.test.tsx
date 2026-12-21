import { Platform } from 'react-native';
import { useSendRouteStore } from '../src/features/send-route/store';
/* eslint-disable @typescript-eslint/no-require-imports -- Native module factories must load mocks lazily. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render as renderNative, waitFor } from '@testing-library/react-native';
import { LocationSearchScreen } from '../src/screens/location/LocationSearchScreen';

let mockLiveFix: { latitude: number; longitude: number; accuracy: number; timestamp: number } | null = null;
const mockReverse = jest.fn();
const mockCoverage = jest.fn();
jest.mock('../src/screens/home/nearby-stores/nearbyStoresQuery', () => ({ nearbyStoresQuery: (location: { latitude: number; longitude: number }) => ({ queryKey: ['test-coverage', location.latitude, location.longitude], queryFn: () => mockCoverage(), staleTime: Infinity }) }));
const mockGeocode = jest.fn();
const mockGetCamera = jest.fn();
const mockCoordinateForPoint = jest.fn();
const mockAnimateCamera = jest.fn();
const mockSetLocation = jest.fn();
const mockNavigate = jest.fn();
const mockReset = jest.fn();
const mockDeviceFix = jest.fn();
const mockRecentDeviceFix = jest.fn();
const mockAdoptDeviceFix = jest.fn();
const mockFetchAddresses = jest.fn();
const mockSetDefault = jest.fn();
const mockGoBack = jest.fn();
const mockCanGoBack = jest.fn();
const mockReplace = jest.fn();
const mockPop = jest.fn(), mockPopTo = jest.fn();
let mockRoutes: string[] = [];
let mockFocused = true;
let mockNavigationState = { index: 0, routes: [{ key: 'location', name: 'LocationSearch' }] };
const mockLiveLocation = jest.fn();
jest.mock('../src/api/addresses', () => ({ fetchAddresses: (...args: any[]) => mockFetchAddresses(...args), setDefaultAddress: (...args: any[]) => mockSetDefault(...args) }));

jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused, useNavigationState: (select: any) => select(mockNavigationState) }));
jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
jest.mock('../src/components/DismissKeyboardView', () => ({ DismissKeyboardView: ({ children }: any) => children }));
jest.mock('../src/location/useLiveLocation', () => ({ useLiveLocation: (...args: any[]) => { mockLiveLocation(...args); return { fix: mockLiveFix, adoptDeviceFix: mockAdoptDeviceFix }; } }));
jest.mock('../src/location/deviceLocation', () => ({ getRecentDeviceFix: () => mockRecentDeviceFix(), getDeviceLocationFix: (...args: any[]) => mockDeviceFix(...args) }));
jest.mock('../src/store/useAuthStore', () => ({ useAuthStore: Object.assign((select: any) => select({ accessToken: 'test', customerId:'customer', exitGuestMode: jest.fn() }), { getState: () => ({ sessionEpoch: 1, customerId: 'customer' }) }) }));
jest.mock('../src/store/useLocationStore', () => ({ useLocationStore: (select: any) => select({ setLocation: mockSetLocation }) }));
jest.mock('../src/store/useRecentSearchesStore', () => ({ useRecentSearchesStore: (select: any) => select({ add: jest.fn() }) }));
jest.mock('../src/location/geocoding', () => ({
  reverseGeocode: (...args: any[]) => mockReverse(...args),
  requestLocationPermission: async () => false,
  searchPlaces: async () => [],
  geocodeAddress: (...args: any[]) => mockGeocode(...args),
  getCurrentCoordinates: async () => ({ latitude: 13.2, longitude: 74.7 }),
  distanceKm: () => 0,
  formatDistance: () => '',
}));
jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Map = React.forwardRef((props: any, ref: any) => {
    React.useImperativeHandle(ref, () => ({ coordinateForPoint: mockCoordinateForPoint, animateCamera: mockAnimateCamera }));
    const create = Reflect.get(React, 'createElement');
    return create(View, { ...props, testID: 'map' });
  });
  Map.displayName = 'MockMap';
  return { __esModule: true, default: Map, Marker: View, Circle: View, PROVIDER_GOOGLE: 'google' };
});

function screen(params = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } });
  return <QueryClientProvider client={client}><LocationSearchScreen navigation={{ navigate: mockNavigate, reset: mockReset, goBack: mockGoBack, canGoBack: mockCanGoBack, replace: mockReplace, pop: mockPop, popTo: mockPopTo, getState: () => ({ routes: mockRoutes.map(name => ({ name })) }) } as any}
    route={{ params, key: 'location', name: 'LocationSearch' } as any} /></QueryClientProvider>;
}
async function render(element: React.ReactElement) {
  const view = await renderNative(element);
  // The native map mounts only once its container has a real size.
  await fireEvent(view.getByTestId('map-area'), 'layout', { nativeEvent: { layout: { height: 800, width: 360, x: 0, y: 0 } } });
  return view;
}
async function settleTimers() {
  await act(async () => { jest.advanceTimersByTime(400); });
  await act(async () => { jest.advanceTimersByTime(10); });
}
async function pressConfirm(view: Awaited<ReturnType<typeof render>>) {
  // Flush the async coverage result and React Query's scheduled notification.
  await act(async () => { jest.advanceTimersByTime(10); });
  await act(async () => { jest.advanceTimersByTime(10); });
  await fireEvent.press(view.getByTestId('map-confirm-action'));
}
async function layoutAddressCard(view: Awaited<ReturnType<typeof render>>, height = 200) {
  await fireEvent(view.getByTestId('location-address-card'), 'layout', {
    nativeEvent: { layout: { height, width: 328, x: 16, y: 580 } },
  });
}
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockRoutes = [];
  mockFocused = true;
  mockNavigationState = { index: 0, routes: [{ key: 'location', name: 'LocationSearch' }] };
  mockCoverage.mockResolvedValue([{ id: 'store' }]);
  mockCanGoBack.mockReturnValue(true);
  mockLiveFix = null;
  mockRecentDeviceFix.mockReturnValue(null);
  mockFetchAddresses.mockResolvedValue([]);
  mockSetDefault.mockResolvedValue({ ok: true });
  mockDeviceFix.mockResolvedValue({ latitude: 13.2, longitude: 74.7, accuracy: 5, timestamp: Date.now() });
  mockAdoptDeviceFix.mockImplementation(fix => { mockLiveFix = fix; return fix; });
  mockGeocode.mockResolvedValue(null);
  mockGetCamera.mockResolvedValue({ center: { latitude: 13.2, longitude: 74.7 } });
  mockCoordinateForPoint.mockImplementation(async () => (await mockGetCamera()).center);
  mockReverse.mockResolvedValue({ addressLabel: 'Real street, Kaup', shortName: 'Real street', city: 'Kaup', resolved: true });
});
afterEach(() => jest.useRealTimers());

it('returns to location choices when onboarding replaced the only stack route', async () => {
  mockCanGoBack.mockReturnValue(false);
  const view = await render(screen());
  await fireEvent.press(view.getByLabelText('Go back'));
  expect(mockReplace).toHaveBeenCalledWith('LocationPermission');
  expect(mockGoBack).not.toHaveBeenCalled();
});

it('preserves the previous screen when changing location from an existing stack', async () => {
  const view = await render(screen());
  await fireEvent.press(view.getByLabelText('Go back'));
  expect(mockGoBack).toHaveBeenCalledTimes(1);
  expect(mockReplace).not.toHaveBeenCalled();
});

it('does not resolve or confirm the launch-zone placeholder before a real selection', async () => {
  const view = await render(screen());
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  await settleTimers();
  expect(mockReverse).not.toHaveBeenCalled();
  await pressConfirm(view);
  expect(mockSetLocation).not.toHaveBeenCalled();
});

it('keeps the full address visible even when it is the same as the headline', async () => {
  mockReverse.mockResolvedValue({ addressLabel: 'Kaup', shortName: 'Kaup', city: '', resolved: true });
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  await settleTimers();
  expect(view.getAllByText('Kaup')).toHaveLength(2);
});

it('blocks unresolved addresses and allows retry for the same selected pin', async () => {
  mockReverse.mockResolvedValueOnce({ addressLabel: '', shortName: 'Pinned location', city: '', resolved: false });
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  await settleTimers();
  expect(view.getByText('Could not check this location')).toBeTruthy();
  await pressConfirm(view);
  expect(mockSetLocation).not.toHaveBeenCalled();
  await settleTimers();
  expect(view.getByText('Real street, Kaup')).toBeTruthy();
  await pressConfirm(view);
  expect(mockSetLocation).toHaveBeenCalledWith({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup', source: 'manual' });
});

it('keeps current-location mode when confirming a GPS-selected pin', async () => {
  mockLiveFix={latitude:13.2,longitude:74.7,accuracy:5,timestamp:Date.now()};
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, fromGps: true }));
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  await fireEvent(view.getByTestId('map'), 'onMapLoaded');
  await layoutAddressCard(view);
  await settleTimers();
  await pressConfirm(view);
  expect(mockSetLocation).toHaveBeenCalledWith({ latitude: 13.2, longitude: 74.7,
    addressLabel: 'Real street, Kaup', city: 'Kaup', source: 'device' });
});

it('ignores an older camera read that completes after a newer gesture', async () => {
  let resolveOld: (value: unknown) => void = () => {};
  mockGetCamera.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
    .mockResolvedValueOnce({ center: { latitude: 13.3, longitude: 74.8 } });
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  const map = view.getByTestId('map');
  let oldEvent: Promise<void> = Promise.resolve();
  await act(async () => { oldEvent = map.props.onRegionChangeComplete({ latitude: 13.2, longitude: 74.7 }); });
  await fireEvent(map, 'onPanDrag');
  await fireEvent(map, 'onRegionChangeComplete', { latitude: 13.3, longitude: 74.8 }, { isGesture: true });
  await act(async () => { resolveOld({ center: { latitude: 13.2, longitude: 74.7 } }); await oldEvent; });
  await settleTimers();
  expect(mockReverse).toHaveBeenCalledTimes(1);
  expect(mockReverse).toHaveBeenCalledWith({ latitude: 13.3, longitude: 74.8 });
});

it('retains a verified pin after an unsuccessful search without blocking confirmation', async () => {
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup' }));
  const input = view.getByPlaceholderText('Search an area or address');
  await fireEvent.changeText(input, 'Unknown address');
  await fireEvent(input, 'onSubmitEditing');
  await pressConfirm(view);
  expect(mockSetLocation).toHaveBeenCalledWith({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup', source: 'manual' });
});

it('asks for the door before confirming an unmoved search result, then confirms on the second tap', async () => {
  mockGeocode.mockResolvedValue({ latitude: 13.2, longitude: 74.7 });
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup' }));
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  const input = view.getByPlaceholderText('Search an area or address');
  await fireEvent.changeText(input, 'Kaup');
  await fireEvent(input, 'onSubmitEditing');
  await settleTimers();
  await pressConfirm(view);
  expect(mockSetLocation).not.toHaveBeenCalled();
  expect(view.getByText('Is the pin on your door? Drag the map to adjust, or tap Confirm again')).toBeTruthy();
  await pressConfirm(view);
  await waitFor(() => expect(mockSetLocation).toHaveBeenCalled());
});

it('does not starve an address request when the map reports minor GPS settling', async () => {
  let resolveAddress: (value: unknown) => void = () => {};
  mockReverse.mockImplementationOnce(() => new Promise(resolve => { resolveAddress = resolve; }));
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  const map = view.getByTestId('map');
  await fireEvent(map, 'onMapReady');
  await settleTimers();
  await fireEvent(map, 'onRegionChangeComplete', { latitude: 13.20001, longitude: 74.7 });
  await act(async () => resolveAddress({ addressLabel: 'Real street, Kaup', shortName: 'Real street', city: 'Kaup', resolved: true }));
  expect(view.getByText('Real street, Kaup')).toBeTruthy();
  expect(mockReverse).toHaveBeenCalledTimes(1);
});

it('resolves a current-location action without waiting for a native settle and rejects an old animation target', async () => {
  // Permission is initially denied by the screen mock, so allow the explicit
  // action through its permission check for this test.
  const geocoding = require('../src/location/geocoding');
  const originalPermission = geocoding.requestLocationPermission;
  geocoding.requestLocationPermission = async () => true;
  try {
    mockGetCamera.mockResolvedValue({ center: { latitude: 13.3, longitude: 74.8 } });
    const view = await render(screen());
    await fireEvent(view.getByTestId('map'), 'onMapLoaded');
    await fireEvent.press(view.getByText('Current location'));
    await fireEvent(view.getByTestId('map'), 'onRegionChangeComplete', { latitude: 13.3, longitude: 74.8 });
    await settleTimers();
    expect(mockReverse).toHaveBeenCalledTimes(1);
    expect(mockReverse).toHaveBeenCalledWith({ latitude: 13.2, longitude: 74.7 });
    expect(view.getByText('Real street, Kaup')).toBeTruthy();
    const target = mockAnimateCamera.mock.calls.at(-1)[0].center;
    expect(target).toEqual({ latitude: mockLiveFix!.latitude, longitude: mockLiveFix!.longitude });

    expect(view.getByTestId('live-location-pin')).toBeTruthy();
  expect(view.queryByTestId('live-location-pulse')).toBeNull();
  expect(view.getAllByTestId('delivery-pin-artwork').length).toBeGreaterThan(0);
  expect(view.getByTestId('device-location-dot-marker')).toBeTruthy();
    expect(view.queryByTestId('manual-location-pin')).toBeNull();
    expect(mockAdoptDeviceFix).toHaveBeenCalledTimes(1);
  } finally {
    geocoding.requestLocationPermission = originalPermission;
  }
});

it('does not recenter or reanchor the dot if the user pans during acquisition', async () => {
  const geocoding = require('../src/location/geocoding');
  const originalPermission = geocoding.requestLocationPermission;
  geocoding.requestLocationPermission = async () => true;
  let resolveFix!: (fix: unknown) => void;
  mockDeviceFix.mockImplementationOnce(() => new Promise(resolve => { resolveFix = resolve; }));
  try {
    const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup' }));
    const pending = fireEvent.press(view.getByText('Current location'));
    await waitFor(() => expect(mockDeviceFix).toHaveBeenCalledTimes(1));
    const map = view.getByTestId('map');
    await fireEvent(map, 'onPanDrag');
    mockGetCamera.mockResolvedValue({ center: { latitude: 13.3, longitude: 74.8 } });
    await fireEvent(map, 'onRegionChangeComplete', { latitude: 13.3, longitude: 74.8 }, { isGesture: true });
    await act(async () => {
      resolveFix({ latitude: 13.2, longitude: 74.7, accuracy: 5, timestamp: Date.now() });
      await pending;
    });
    expect(mockAdoptDeviceFix).not.toHaveBeenCalled();
    expect(mockAnimateCamera).not.toHaveBeenCalled();
    await settleTimers();
    expect(mockReverse).toHaveBeenLastCalledWith({ latitude: 13.3, longitude: 74.8 });
  } finally {
    geocoding.requestLocationPermission = originalPermission;
  }
});

it('keeps the manually selected delivery pin when a later GPS update arrives', async () => {
  mockLiveFix = { latitude: 13.2, longitude: 74.7, accuracy: 5, timestamp: Date.now() };
  const view = await render(screen());
  const map = view.getByTestId('map');
  await fireEvent(map, 'onMapReady');
  await fireEvent(map, 'onMapLoaded');
  await layoutAddressCard(view);
  await settleTimers();
  expect(mockAnimateCamera).toHaveBeenCalledTimes(1);
  mockGetCamera.mockResolvedValue({ center: { latitude: 13.3, longitude: 74.8 } });
  await fireEvent(map, 'onPanDrag');
  await fireEvent(map, 'onRegionChangeComplete', { latitude: 13.3, longitude: 74.8 }, { isGesture: true });
  await settleTimers();
  mockLiveFix = { latitude: 13.2002, longitude: 74.7002, accuracy: 5, timestamp: Date.now() + 5000 };
  await view.rerender(screen());
  await settleTimers();
  expect(mockAnimateCamera).toHaveBeenCalledTimes(1);
  await pressConfirm(view);
  expect(mockSetLocation).toHaveBeenCalledWith({ latitude: 13.3, longitude: 74.8, addressLabel: 'Real street, Kaup', city: 'Kaup', source: 'manual' });
  expect(view.queryByTestId('live-location-pin')).toBeNull();
});

it('reuses a saved address at the selected pin instead of adding its details again', async () => {
  mockFetchAddresses.mockResolvedValue([{ id: 'saved', latitude: 13.2, longitude: 74.7, is_default: true }]);
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup', intent: 'address-book' }));
  await pressConfirm(view);
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(mockSetDefault).toHaveBeenCalledWith('saved');
  expect(mockSetLocation).toHaveBeenCalledWith(expect.objectContaining({latitude:13.2,longitude:74.7}));
});
it('opens the existing receiver-details form for a genuinely new pin', async () => {
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup', intent: 'address-book' }));
  await pressConfirm(view);
  expect(mockNavigate).toHaveBeenCalledWith('AddressForm', { latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup' });
  expect(mockSetDefault).not.toHaveBeenCalled();
  expect(mockFetchAddresses).toHaveBeenCalledTimes(1);
});
it('covers the map until tiles render and uses a light native loading background', async () => {
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  expect(view.getByTestId('map').props.userInterfaceStyle).toBe('light');
  expect(view.getByTestId('map').props.loadingEnabled).toBe(true);
  expect(view.getByTestId('map-loading-cover')).toBeTruthy();
  await fireEvent(view.getByTestId('map'), 'onMapLoaded');
  expect(view.queryByTestId('map-loading-cover')).toBeNull();
});
it('offers a fresh native map instance when loading stalls', async () => {
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  await act(async () => { jest.advanceTimersByTime(10000); });
  await fireEvent.press(view.getByLabelText('Retry loading map'));
  expect(view.getByLabelText('Loading map')).toBeTruthy();
  expect(view.queryByLabelText('Retry loading map')).toBeNull();
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(mockSetLocation).not.toHaveBeenCalled();
});


it('locks the pin on a precise fix and ignores small GPS wobble afterwards', async () => {
  mockLiveFix = { latitude: 13.2, longitude: 74.7, accuracy: 5, timestamp: Date.now() };
  const view = await render(screen({ fromGps: true }));
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  await fireEvent(view.getByTestId('map'), 'onMapLoaded');
  await layoutAddressCard(view);
  await settleTimers();
  mockLiveFix = { ...mockLiveFix, latitude: 13.20001, timestamp: Date.now() };
  await view.rerender(screen({ fromGps: true }));
  const target = { latitude: 13.2, longitude: 74.7 };
  expect(view.getByTestId('live-location-pin')).toBeTruthy();
  expect(view.queryByTestId('live-location-pulse')).toBeNull();
  expect(view.getAllByTestId('delivery-pin-artwork').length).toBeGreaterThan(0);
  expect(view.getByTestId('device-location-dot-marker')).toBeTruthy();

  expect(mockAnimateCamera).toHaveBeenCalledTimes(1);
  await pressConfirm(view);
  expect(mockSetLocation).toHaveBeenCalledWith(expect.objectContaining(target));
});

it('never places the pin on a coarse fix, then moves it once a precise one arrives', async () => {
  const geocoding = require('../src/location/geocoding');
  const originalPermission = geocoding.requestLocationPermission;
  geocoding.requestLocationPermission = async () => true;
  try {
  mockLiveFix = { latitude: 13.25, longitude: 74.75, accuracy: 400, timestamp: Date.now() };
  const view = await render(screen({}));
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  await fireEvent(view.getByTestId('map'), 'onMapLoaded');
  await layoutAddressCard(view);
  await settleTimers();
  expect(mockAnimateCamera).not.toHaveBeenCalled();
  expect(view.getByTestId('locating-cover')).toBeTruthy();
  mockLiveFix = { latitude: 13.2, longitude: 74.7, accuracy: 12, timestamp: Date.now() };
  await view.rerender(screen({}));
  await settleTimers();
  expect(mockAnimateCamera).toHaveBeenCalledTimes(1);
  expect(view.queryByTestId('locating-cover')).toBeNull();
  } finally { geocoding.requestLocationPermission = originalPermission; }
});

it('moves a placed pin only for a clearly more precise reading', async () => {
  mockLiveFix = { latitude: 13.2, longitude: 74.7, accuracy: 45, timestamp: Date.now() };
  const view = await render(screen({}));
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  await fireEvent(view.getByTestId('map'), 'onMapLoaded');
  await layoutAddressCard(view);
  await settleTimers();
  expect(mockAnimateCamera).toHaveBeenCalledTimes(1);
  mockLiveFix = { latitude: 13.2002, longitude: 74.7, accuracy: 40, timestamp: Date.now() };
  await view.rerender(screen({}));
  await settleTimers();
  expect(mockAnimateCamera).toHaveBeenCalledTimes(1);
  mockLiveFix = { latitude: 13.2003, longitude: 74.7, accuracy: 8, timestamp: Date.now() };
  await view.rerender(screen({}));
  await settleTimers();
  expect(mockAnimateCamera).toHaveBeenCalledTimes(2);
});

it('requests a fresh acquisition instead of reusing the previous cached point', async () => {
  const geo = require('../src/location/geocoding');
  const original = geo.requestLocationPermission;
  geo.requestLocationPermission = async () => true;
  mockRecentDeviceFix.mockReturnValue({ latitude: 13.2, longitude: 74.7, accuracy: 10, timestamp: Date.now() });
  try {
    const view = await render(screen());
    await fireEvent(view.getByTestId('map'), 'onMapLoaded');
    await fireEvent.press(view.getByText('Current location'));
    expect(mockDeviceFix).toHaveBeenCalledTimes(1);
    expect(mockDeviceFix).toHaveBeenCalledWith({ fresh: true });
    expect(mockAdoptDeviceFix).toHaveBeenCalledWith(expect.objectContaining({ accuracy: 5 }));
  } finally { geo.requestLocationPermission = original; }
});

it('waits for rendered tiles and measured card layout before the first GPS camera command', async () => {
  mockLiveFix = { latitude: 13.2, longitude: 74.7, accuracy: 5, timestamp: Date.now() };
  const view = await render(screen({ fromGps: true }));
  const map = view.getByTestId('map');
  await fireEvent(map, 'onMapReady');
  await settleTimers();
  expect(mockAnimateCamera).not.toHaveBeenCalled();
  await fireEvent(map, 'onMapLoaded');
  await settleTimers();
  expect(mockAnimateCamera).not.toHaveBeenCalled();
  await layoutAddressCard(view);
  await settleTimers();
  expect(mockAnimateCamera).toHaveBeenCalledTimes(1);
  expect(mockAnimateCamera.mock.calls[0][0].center).toEqual({ latitude: 13.2, longitude: 74.7 });
});

it('recenters an unchanged GPS fix after the address card changes the visible map area', async () => {
  mockLiveFix = { latitude: 13.2, longitude: 74.7, accuracy: 5, timestamp: Date.now() };
  const view = await render(screen({ fromGps: true }));
  const map = view.getByTestId('map');
  await fireEvent(map, 'onMapReady');
  await fireEvent(map, 'onMapLoaded');
  await layoutAddressCard(view);
  await settleTimers();
  mockAnimateCamera.mockClear();
  await layoutAddressCard(view, 260);
  await settleTimers();
  expect(mockAnimateCamera).toHaveBeenCalledTimes(1);
  expect(mockAnimateCamera.mock.calls[0][0].center).toEqual({ latitude: 13.2, longitude: 74.7 });
  // A footer resize must not cancel an in-flight detail-zoom animation.
  expect(mockAnimateCamera.mock.calls[0][0].zoom).toBe(18.5);
});

it('selects the coordinate under the visible pin instead of the provider camera centre', async () => {
  const pin = { latitude: 13.3001, longitude: 74.8001 };
  mockCoordinateForPoint.mockResolvedValue(pin);
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  await layoutAddressCard(view);
  const map = view.getByTestId('map');
  await fireEvent(map, 'onPanDrag');
  await fireEvent(map, 'onRegionChangeComplete', { latitude: 13.3, longitude: 74.8 });
  await settleTimers();
  expect(mockCoordinateForPoint).toHaveBeenCalledWith({ x: 180, y: 292 });
  expect(mockReverse).toHaveBeenLastCalledWith(pin);
  await pressConfirm(view);
  expect(mockSetLocation).toHaveBeenCalledWith(expect.objectContaining(pin));
});

it('blocks confirmation if the native map cannot project the selected pin', async () => {
  mockCoordinateForPoint.mockRejectedValue(new Error('native view unavailable'));
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Old address' }));
  const map = view.getByTestId('map');
  await fireEvent(map, 'onPanDrag');
  await fireEvent(map, 'onRegionChangeComplete', { latitude: 13.3, longitude: 74.8 });
  expect(view.getByText('Couldn’t read this spot. Move the map slightly or use your current location.')).toBeTruthy();
  await pressConfirm(view);
  expect(mockSetLocation).not.toHaveBeenCalled();
});

it('resets Apple Maps altitude as well as Google Maps zoom when recentering', async () => {
  const geo = require('../src/location/geocoding');
  const original = geo.requestLocationPermission;
  geo.requestLocationPermission = async () => true;
  try {
    const view = await render(screen());
    await fireEvent(view.getByTestId('map'), 'onMapLoaded');
    await fireEvent.press(view.getByText('Current location'));
    expect(mockAnimateCamera).toHaveBeenLastCalledWith(expect.objectContaining({
      altitude: 300, zoom: 18.5, pitch: 0, heading: 0,
    }), expect.anything());
  } finally { geo.requestLocationPermission = original; }
});

it('supplies an ordered zoom range so Google Maps iOS cannot receive min 14 and default max 0', async () => {
  const view = await render(screen());
  const { minZoomLevel, maxZoomLevel } = view.getByTestId('map').props;
  expect(minZoomLevel).toBe(14);
  expect(maxZoomLevel).toBe(21);
  expect(maxZoomLevel).toBeGreaterThan(minZoomLevel);
});

it('shows one accuracy circle in metres and a live dot that follows device fixes', async () => {
  mockLiveFix = { latitude: 13.2, longitude: 74.7, accuracy: 5, timestamp: Date.now() };
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  expect(view.getByTestId('device-location-accuracy-circle').props.radius).toBe(5);
  expect(view.getByTestId('device-location-dot-marker').props.coordinate).toEqual({latitude:13.2,longitude:74.7});
  await fireEvent(view.getByTestId('device-location-dot'),'layout',{nativeEvent:{layout:{width:18,height:18,x:0,y:0}}});
  await settleTimers();
  expect(view.getByTestId('device-location-dot-marker').props.tracksViewChanges).toBe(false);
  mockLiveFix = { ...mockLiveFix, latitude: 13.21, accuracy: 20, timestamp: Date.now() };
  await view.rerender(screen({ latitude: 13.2, longitude: 74.7 }));
  expect(view.getByTestId('device-location-dot-marker').props.coordinate.latitude).toBe(13.21);
  expect(view.getByTestId('device-location-accuracy-circle').props.radius).toBe(20);
  mockLiveFix = null;
  await view.rerender(screen({ latitude: 13.2, longitude: 74.7 }));
  expect(view.queryByTestId('device-location-accuracy-circle')).toBeNull();
  expect(view.queryByTestId('device-location-dot-marker')).toBeNull();
});

it('keeps following real movement until the user drags the map', async () => {
  mockLiveFix = {latitude:13.2,longitude:74.7,accuracy:5,timestamp:Date.now()};
  const view=await render(screen({fromGps:true}));
  await fireEvent(view.getByTestId('map'),'onMapReady');
  await fireEvent(view.getByTestId('map'),'onMapLoaded');
  await layoutAddressCard(view);await settleTimers();
  await act(async()=>{jest.advanceTimersByTime(1500);});
  mockAnimateCamera.mockClear();
  mockLiveFix={...mockLiveFix,latitude:13.2002,timestamp:Date.now()};
  await view.rerender(screen({fromGps:true}));await settleTimers();
  expect(mockAnimateCamera.mock.calls.at(-1)[0].center.latitude).toBe(13.2002);
  await fireEvent(view.getByTestId('map'),'onPanDrag');
  mockAnimateCamera.mockClear();
  await act(async()=>{jest.advanceTimersByTime(1500);});
  mockLiveFix={...mockLiveFix,latitude:13.2004,timestamp:Date.now()};
  await view.rerender(screen({fromGps:true}));await settleTimers();
  expect(mockAnimateCamera).not.toHaveBeenCalled();
});

it('blocks saving an out-of-coverage pin and offers a new location search', async () => {
  mockCoverage.mockResolvedValue([]);
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Outside area' }));
  await settleTimers();
  expect(view.getByText('Sorry, we’re not here yet')).toBeTruthy();
  await pressConfirm(view);
  expect(mockSetLocation).not.toHaveBeenCalled();
  expect(mockNavigate).not.toHaveBeenCalled();
});
it('keeps a failed coverage request separate from outside-service-area status', async () => {
  mockCoverage.mockRejectedValue(new Error('offline'));
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Selected place' }));
  await settleTimers();
  expect(view.getByText('Could not check this location')).toBeTruthy();
  expect(view.queryByText('Sorry, we’re not here yet')).toBeNull();
  mockCoverage.mockResolvedValue([{ id: 'store' }]);
  await pressConfirm(view);
  await settleTimers();
  expect(mockSetLocation).not.toHaveBeenCalled();
  await pressConfirm(view);
  expect(mockSetLocation).toHaveBeenCalled();
});

it('remeasures the whole bottom stack when its content shrinks', async () => {
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  await layoutAddressCard(view, 280);
  const expanded = view.getByTestId('map').props.mapPadding.bottom;
  await layoutAddressCard(view, 190);
  expect(view.getByTestId('map').props.mapPadding.bottom).toBe(expanded - 90);
});

it('returns a changed map pin to the existing details form instead of stacking another form', async () => {
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup', intent: 'address-book', returnToAddressForm: true }));
  await pressConfirm(view);
  expect(mockPopTo).toHaveBeenCalledWith('AddressForm', { latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup' }, { merge: true });
  expect(mockNavigate).not.toHaveBeenCalled();
});
it('closes the home picker as well as the map when reusing a saved address', async () => {
  mockRoutes = ['Home', 'SelectLocation', 'LocationSearch'];
  mockFetchAddresses.mockResolvedValue([{ id: 'saved', latitude: 13.2, longitude: 74.7, is_default: true }]);
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup', intent: 'address-book', selectedAddressId: 'saved' }));
  await pressConfirm(view);
  await waitFor(() => expect(mockPop).toHaveBeenCalledWith(2));
  expect(mockSetDefault).toHaveBeenCalledWith('saved');
  expect(mockNavigate).not.toHaveBeenCalledWith('AddressForm', expect.anything());
});

it('preserves the explicitly selected recipient when two saved addresses share a pin', async () => {
  mockFetchAddresses.mockResolvedValue([
    { id: 'default', latitude: 13.2, longitude: 74.7, is_default: true },
    { id: 'friend', latitude: 13.2, longitude: 74.7, is_default: false },
  ]);
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Real street, Kaup', city: 'Kaup', intent: 'address-book', selectedAddressId: 'friend' }));
  await pressConfirm(view);
  await waitFor(() => expect(mockSetDefault).toHaveBeenCalledWith('friend'));
});

it('continues with one existing address without adding any saved-address UI',async()=>{
 mockFetchAddresses.mockResolvedValue([
  {id:'home',label:'Home',line1:'Flat 1',recipient_name:'One',latitude:13.2,longitude:74.7,is_default:true},
  {id:'friend',label:'Other',line1:'Flat 2',recipient_name:'Two',latitude:13.2,longitude:74.7,is_default:false},
 ]);
 const view=await render(screen({latitude:13.2,longitude:74.7,addressLabel:'Real street, Kaup',intent:'address-book'}));
 await pressConfirm(view);
 expect(mockSetDefault).toHaveBeenCalledWith('home');
 expect(view.queryByText('Already saved at this location')).toBeNull();
 expect(view.queryByRole('radio')).toBeNull();
 expect(view.getByLabelText('Continue')).toBeTruthy();
 expect(mockNavigate).not.toHaveBeenCalled();
});

it('does not offer new address creation before the saved-address check finishes',async()=>{
 mockFetchAddresses.mockImplementation(()=>new Promise(()=>{}));
 const view=await render(screen({latitude:13.2,longitude:74.7,addressLabel:'Real street, Kaup',intent:'address-book'}));
 await pressConfirm(view);
 expect(view.getByLabelText('Checking saved addresses…').props.accessibilityState.disabled).toBe(true);
 expect(mockNavigate).not.toHaveBeenCalled();
});

it('opens the existing address form for a new Send pin without committing it or changing groceries', async () => {
  useSendRouteStore.getState().clear();
  const sendSelection = useSendRouteStore.getState().begin('pickup', 1);
  const view = await render(screen({ latitude: 13.3, longitude: 74.7, addressLabel: 'Pickup market', sendSelection }));
  await pressConfirm(view);
  expect(useSendRouteStore.getState().pickup).toBeUndefined();
  expect(useSendRouteStore.getState().pending).toEqual(sendSelection);
  expect(mockNavigate).toHaveBeenCalledWith('AddressForm',expect.objectContaining({sendSelection,addressLabel:'Pickup market'}));
  expect(mockSetLocation).not.toHaveBeenCalled();expect(mockSetDefault).not.toHaveBeenCalled();expect(mockCoverage).not.toHaveBeenCalled();
});
it('returns a pin edit to the open Send address form without consuming its selection',async()=>{
  useSendRouteStore.getState().clear();
  const sendSelection=useSendRouteStore.getState().begin('drop',1,'SendDeliveryDetails');
  const view=await render(screen({latitude:13.3,longitude:74.7,addressLabel:'New road',sendSelection,returnToAddressForm:true}));
  await pressConfirm(view);
  expect(mockPopTo).toHaveBeenCalledWith('AddressForm',expect.objectContaining({sendSelection,addressLabel:'New road'}),{merge:true});
  expect(useSendRouteStore.getState().drop).toBeUndefined();expect(useSendRouteStore.getState().pending).toEqual(sendSelection);
});
it('reuses the explicitly selected saved Send recipient without making it the grocery default',async()=>{
  useSendRouteStore.getState().clear();
  const sendSelection=useSendRouteStore.getState().begin('drop',1,'SendDeliveryDetails');
  mockFetchAddresses.mockResolvedValue([
    {id:'default',latitude:13.3,longitude:74.7,is_default:true,line1:'Default flat',recipient_name:'Other recipient',recipient_phone:'+919000000002'},
    {id:'friend',latitude:13.3,longitude:74.7,is_default:false,line1:'Flat 4, Pickup market',recipient_name:'Friend',recipient_phone:'+919876543210',delivery_instructions:'Gate 2'},
  ]);
  const view=await render(screen({latitude:13.3,longitude:74.7,addressLabel:'Pickup market',sendSelection,selectedAddressId:'friend'}));
  await pressConfirm(view);
  await waitFor(()=>expect(mockPopTo).toHaveBeenCalledWith('SendDeliveryDetails'));
  expect(useSendRouteStore.getState().drop).toMatchObject({addressId:'friend',addressLabel:'Flat 4, Pickup market'});
  expect(useSendRouteStore.getState().details).toMatchObject({dropContact:{name:'Friend',phone:'9876543210'},dropNote:'Gate 2'});
  expect(mockSetDefault).not.toHaveBeenCalled();expect(mockSetLocation).not.toHaveBeenCalled();
});
it('requires new details when the pin moves away from the selected saved Send address',async()=>{
  useSendRouteStore.getState().clear();const sendSelection=useSendRouteStore.getState().begin('drop',1);
  mockFetchAddresses.mockResolvedValue([{id:'friend',latitude:14,longitude:75,line1:'Old flat',recipient_name:'Friend',recipient_phone:'+919876543210'}]);
  const view=await render(screen({latitude:13.3,longitude:74.7,addressLabel:'Different road',sendSelection,selectedAddressId:'friend'}));
  await pressConfirm(view);
  await waitFor(()=>expect(mockNavigate).toHaveBeenCalledWith('AddressForm',expect.objectContaining({sendSelection,address:undefined})));
  expect(useSendRouteStore.getState().drop).toBeUndefined();
});

it('automatically places a new GPS selection at the device instead of the old supplied address',async()=>{
  const params={latitude:12,longitude:73,addressLabel:'Old delivery address',fromGps:true};
  const view=await render(screen(params));
  await fireEvent(view.getByTestId('map'),'onMapReady');
  await fireEvent(view.getByTestId('map'),'onMapLoaded');
  await layoutAddressCard(view);await settleTimers();
  expect(mockReverse).not.toHaveBeenCalled();
  await pressConfirm(view);expect(mockSetLocation).not.toHaveBeenCalled();
  mockLiveFix={latitude:13.2,longitude:74.7,accuracy:8,timestamp:Date.now()};
  await view.rerender(screen(params));await settleTimers();
  expect(mockAnimateCamera.mock.calls.at(-1)[0].center).toEqual({latitude:13.2,longitude:74.7});
  expect(mockReverse).toHaveBeenLastCalledWith({latitude:13.2,longitude:74.7});
  expect(view.queryByText('Old delivery address')).toBeNull();
});

it('shows the accurate Android device dot while following and after a manual pan',async()=>{
  const platform=jest.replaceProperty(Platform,'OS','android');
  try{
    mockLiveFix={latitude:13.2,longitude:74.7,accuracy:8,timestamp:Date.now()};
    const view=await render(screen({fromGps:true}));
    expect(view.getByTestId('device-location-dot-marker')).toBeTruthy();
    expect(view.getByTestId('device-location-accuracy-circle').props.radius).toBe(8);
    await fireEvent(view.getByTestId('map'),'onPanDrag');
    expect(view.getByTestId('device-location-dot-marker')).toBeTruthy();
    expect(view.getByTestId('device-location-accuracy-circle').props.radius).toBe(8);
    await view.unmount();
  }finally{platform.restore();}
});

it('waits for a precise Android entry fix before mounting the map at the real device position',async()=>{
 const platform=jest.replaceProperty(Platform,'OS','android');
 const geo=require('../src/location/geocoding');
 const permission=geo.requestLocationPermission;
 geo.requestLocationPermission=async()=>true;
 try{
  const view=await render(screen({fromGps:true,intent:'address-book'}));
  expect(view.queryByTestId('map')).toBeNull();
  expect(view.getByTestId('map-loading-cover')).toBeTruthy();
  mockLiveFix={latitude:13.2,longitude:74.7,accuracy:200,timestamp:Date.now()};
  await view.rerender(screen({fromGps:true,intent:'address-book'}));
  expect(view.queryByTestId('map')).toBeNull();
  mockLiveFix={latitude:13.2,longitude:74.7,accuracy:8,timestamp:Date.now()};
  await view.rerender(screen({fromGps:true,intent:'address-book'}));
  expect(view.getByTestId('map').props.initialCamera.center).toEqual({latitude:13.2,longitude:74.7});
  await view.unmount();
 }finally{platform.restore();geo.requestLocationPermission=permission;}
});

it('keeps the loaded map and GPS watch through address details and back without moving the chosen pin',async()=>{
 const geo=require('../src/location/geocoding');
 const permission=geo.requestLocationPermission;
 geo.requestLocationPermission=async()=>true;
 try{
  mockLiveFix={latitude:13.2,longitude:74.7,accuracy:8,timestamp:Date.now()};
  const params={fromGps:true,intent:'address-book'};
  const view=await render(screen(params));
  await fireEvent(view.getByTestId('map'),'onMapReady');
  await fireEvent(view.getByTestId('map'),'onMapLoaded');
  await settleTimers();
  mockFocused=false;
  mockNavigationState={index:1,routes:[{key:'location',name:'LocationSearch'},{key:'details',name:'AddressForm'}]};
  await view.rerender(screen(params));
  expect(mockLiveLocation).toHaveBeenLastCalledWith(true,true);
  mockAnimateCamera.mockClear();
  mockLiveFix={...mockLiveFix,latitude:13.3,timestamp:Date.now()};
  await view.rerender(screen(params));
  expect(mockAnimateCamera).not.toHaveBeenCalled();
  expect(view.queryByTestId('map-loading-cover')).toBeNull();
  mockFocused=true;
  mockNavigationState={index:0,routes:[{key:'location',name:'LocationSearch'}]};
  await view.rerender(screen(params));
  expect(mockLiveLocation).toHaveBeenLastCalledWith(true,true);
  expect(view.queryByTestId('map-loading-cover')).toBeNull();
  await view.unmount();
 }finally{geo.requestLocationPermission=permission;}
});

it('blocks saving an out-of-coverage pin and offers a new location search', async () => {
  mockCoverage.mockResolvedValue([]);
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Outside area' }));
  await settleTimers();
  expect(view.getByText('Sorry, we’re not here yet')).toBeTruthy();
  await pressConfirm(view);
  expect(mockSetLocation).not.toHaveBeenCalled();
  expect(mockNavigate).not.toHaveBeenCalled();
});
it('keeps a failed coverage request separate from outside-service-area status', async () => {
  mockCoverage.mockRejectedValue(new Error('offline'));
  const view = await render(screen({ latitude: 13.2, longitude: 74.7, addressLabel: 'Selected place' }));
  await settleTimers();
  expect(view.getByText('Could not check this location')).toBeTruthy();
  expect(view.queryByText('Sorry, we’re not here yet')).toBeNull();
  mockCoverage.mockResolvedValue([{ id: 'store' }]);
  await pressConfirm(view);
  await settleTimers();
  expect(mockSetLocation).not.toHaveBeenCalled();
  await pressConfirm(view);
  expect(mockSetLocation).toHaveBeenCalled();
});

it('remeasures the whole bottom stack when its content shrinks', async () => {
  const view = await render(screen({ latitude: 13.2, longitude: 74.7 }));
  await fireEvent(view.getByTestId('map'), 'onMapReady');
  await layoutAddressCard(view, 280);
  const expanded = view.getByTestId('map').props.mapPadding.bottom;
  await layoutAddressCard(view, 190);
  expect(view.getByTestId('map').props.mapPadding.bottom).toBe(expanded - 90);
});
