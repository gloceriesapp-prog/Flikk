/* eslint-disable @typescript-eslint/no-require-imports -- Jest mock factories load modules lazily. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, waitFor } from '@testing-library/react-native';
import { LocationPermissionScreen } from '../src/screens/location/LocationPermissionScreen';
import { MapDeliveryPanel } from '../src/screens/location/components/MapDeliveryPanel';
import {
  HOME_NOTIFICATION_PROMPT_KEY,
  useHomeNotificationPrompt,
} from '../src/features/notifications/useHomeNotificationPrompt';
import { LocationDistancePill } from '../src/screens/home/components/LocationDistancePill';
import type { DeliveryLocation } from '../src/store/useLocationStore';

const mockRequestLocationPermission = jest.fn<Promise<boolean>, []>();
const mockGetCurrentCoordinates = jest.fn<Promise<{ latitude: number; longitude: number }>, []>();
const mockGetInitialLocationSeed = jest.fn<Promise<{ latitude: number; longitude: number } | null>, []>();
const mockNotificationPermission = jest.fn<Promise<string>, []>();
const mockRegisterNotifications = jest.fn<Promise<string>, [boolean?]>();
const mockGetForegroundPermissionsAsync = jest.fn<Promise<{ status: string }>, []>();
const mockGetCurrentPositionAsync = jest.fn();
const mockGetLiveDeviceFix = jest.fn();
const mockRememberDeviceFix = jest.fn();
let mockSavedLocation: DeliveryLocation | null = null;

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('../src/components/ScreenStatusBar', () => ({ ScreenStatusBar: () => null }));
jest.mock('../src/location/geocoding', () => ({
  requestLocationPermission: () => mockRequestLocationPermission(),
  getCurrentCoordinates: () => mockGetCurrentCoordinates(),
  getInitialLocationSeed: () => mockGetInitialLocationSeed(),
  distanceKm: (
    a: { latitude: number; longitude: number },
    b: { latitude: number; longitude: number },
  ) => {
    const dLat = (b.latitude - a.latitude) * 111.32;
    const dLng = (b.longitude - a.longitude) * 111.32 * Math.cos((a.latitude * Math.PI) / 180);
    return Math.hypot(dLat, dLng);
  },
}));
jest.mock('../src/features/notifications/native', () => ({
  notificationPermission: () => mockNotificationPermission(),
  registerNotifications: (ask?: boolean) => mockRegisterNotifications(ask),
}));
jest.mock('expo-location', () => ({
  Accuracy: { High: 4, Balanced: 3 },
  getForegroundPermissionsAsync: () => mockGetForegroundPermissionsAsync(),
  getCurrentPositionAsync: (opts: unknown) => mockGetCurrentPositionAsync(opts),
}));
jest.mock('../src/location/deviceLocation', () => ({
  getLiveDeviceFix: () => mockGetLiveDeviceFix(),
  rememberDeviceFix: (fix: unknown) => mockRememberDeviceFix(fix),
}));
jest.mock('../src/store/useLocationStore', () => ({
  useLocationStore: (selector: (s: { location: DeliveryLocation | null }) => unknown) =>
    selector({ location: mockSavedLocation }),
}));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockSavedLocation = null;
  mockRequestLocationPermission.mockResolvedValue(true);
  mockGetCurrentCoordinates.mockResolvedValue({ latitude: 13.2167, longitude: 74.7469 });
  mockGetInitialLocationSeed.mockResolvedValue(null);
  mockNotificationPermission.mockResolvedValue('undetermined');
  mockRegisterNotifications.mockResolvedValue('granted');
  mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'granted' });
  mockGetLiveDeviceFix.mockReturnValue(null);
  mockGetCurrentPositionAsync.mockResolvedValue({
    coords: { latitude: 13.2167, longitude: 74.7469, accuracy: 10, speed: 0 },
    timestamp: Date.now(),
  });
});

describe('LocationPermissionScreen auto-prompt flow', () => {
  function makeNavigation() {
    return {
      isFocused: jest.fn(() => true),
      replace: jest.fn(),
    } as never;
  }

  it('auto-triggers native permission once and advances with GPS coords when granted', async () => {
    const navigation = makeNavigation() as { replace: jest.Mock };
    await render(<LocationPermissionScreen navigation={navigation as never} route={{ key: 'lp', name: 'LocationPermission' } as never} />);
    await waitFor(() => {
      expect(mockRequestLocationPermission).toHaveBeenCalledTimes(1);
      expect(navigation.replace).toHaveBeenCalledWith('LocationSearch', {
        latitude: 13.2167,
        longitude: 74.7469,
        fromGps: true,
      });
    });
  });

  it('explains first when never asked, and Continue opens the prompt', async () => {
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'undetermined' });
    const navigation = makeNavigation() as { replace: jest.Mock };
    const view = await render(<LocationPermissionScreen navigation={navigation as never} route={{ key: 'lp', name: 'LocationPermission' } as never} />);
    await waitFor(() => expect(view.getByText('Find everything nearby')).toBeTruthy());
    expect(mockRequestLocationPermission).not.toHaveBeenCalled();
    expect(view.queryByText('Choose location manually')).toBeNull();
    await fireEvent.press(view.getByText('Continue'));
    await waitFor(() => expect(mockRequestLocationPermission).toHaveBeenCalledTimes(1));
  });

  it('advances to LocationSearch with skipPermissionPrompt when denied', async () => {
    mockRequestLocationPermission.mockResolvedValue(false);
    const navigation = makeNavigation() as { replace: jest.Mock };
    await render(<LocationPermissionScreen navigation={navigation as never} route={{ key: 'lp', name: 'LocationPermission' } as never} />);
    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith('LocationSearch', {
        skipPermissionPrompt: true,
      });
    });
    expect(mockGetCurrentCoordinates).not.toHaveBeenCalled();
  });

  it('skips re-prompting when tapping Choose location manually', async () => {
    mockGetCurrentCoordinates.mockRejectedValueOnce(new Error('timeout'));
    const navigation = makeNavigation() as { replace: jest.Mock };
    const view = await render(<LocationPermissionScreen navigation={navigation as never} route={{ key: 'lp', name: 'LocationPermission' } as never} />);
    await waitFor(() => {
      expect(view.getByText('Choose location manually')).toBeTruthy();
    });
    await fireEvent.press(view.getByText('Choose location manually'));
    expect(navigation.replace).toHaveBeenCalledWith('LocationSearch', {
      skipPermissionPrompt: true,
    });
  });

  it('opens LocationSearch immediately when a cached fused location seed exists', async () => {
    mockGetInitialLocationSeed.mockResolvedValueOnce({ latitude: 13.2712, longitude: 74.7604 });
    const navigation = makeNavigation() as { replace: jest.Mock };
    await render(<LocationPermissionScreen navigation={navigation as never} route={{ key: 'lp', name: 'LocationPermission' } as never} />);
    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith('LocationSearch', {
        latitude: 13.2712,
        longitude: 74.7604,
        fromGps: true,
      });
    });
    expect(mockGetCurrentCoordinates).not.toHaveBeenCalled();
  });

  it('keeps fallback UI and retry available when GPS lookup fails', async () => {
    mockGetCurrentCoordinates.mockRejectedValueOnce(new Error('timeout'));
    const navigation = makeNavigation() as { replace: jest.Mock };
    const view = await render(<LocationPermissionScreen navigation={navigation as never} route={{ key: 'lp', name: 'LocationPermission' } as never} />);
    await waitFor(() => {
      expect(view.getByText(/Couldn’t get a precise GPS fix yet/)).toBeTruthy();
    });
    expect(navigation.replace).not.toHaveBeenCalled();
    await fireEvent.press(view.getByText('Use my current location'));
    await waitFor(() => {
      expect(navigation.replace).toHaveBeenCalledWith('LocationSearch', {
        latitude: 13.2167,
        longitude: 74.7469,
        fromGps: true,
      });
    });
  });
});

describe('MapDeliveryPanel Skip action', () => {
  const baseProps = {
    coverage: 'checking' as const,
    title: '',
    address: '',
    disabled: true,
    busy: false,
    addressFailed: false,
    addressBook: false,
    onConfirm: jest.fn(),
    onSearch: jest.fn(),
    onRetry: jest.fn(),
  };

  it('renders Skip and calls onSkip when provided', async () => {
    const onSkip = jest.fn();
    const view = await render(<MapDeliveryPanel {...baseProps} onSkip={onSkip} />);
    await fireEvent.press(view.getByTestId('map-skip-action'));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it('hides Skip when omitted', async () => {
    const view = await render(<MapDeliveryPanel {...baseProps} />);
    expect(view.queryByTestId('map-skip-action')).toBeNull();
  });

  it('renders Noon-style outside-service card with warning pin and search action', async () => {
    const onSearch = jest.fn();
    const view = await render(
      <MapDeliveryPanel {...baseProps} coverage="unavailable" onSearch={onSearch} onSkip={jest.fn()} />,
    );
    expect(view.getByTestId('address-card-pin-outside')).toBeTruthy();
    expect(view.getByText('Sorry, we’re not here yet')).toBeTruthy();
    expect(view.getByText('Try searching for a different location')).toBeTruthy();
    await fireEvent.press(view.getByText('Search for your location'));
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it('formats place headline and clean Place, State, India subtitle without Plus Code or pincode', async () => {
    const view = await render(
      <MapDeliveryPanel
        {...baseProps}
        coverage="available"
        disabled={false}
        title="Kurkalu"
        address="7QF5+WRJ, Kurkalu, Udupi, Karnataka 574105, India"
        city="Udupi"
      />,
    );
    expect(view.getByText('Kurkalu')).toBeTruthy();
    expect(view.getByText('Kurkalu, Karnataka, India')).toBeTruthy();
  });

  it('keeps single-word addresses intact without losing the subtitle', async () => {
    const view = await render(
      <MapDeliveryPanel {...baseProps} coverage="available" disabled={false} title="Kaup" address="Kaup" />,
    );
    expect(view.getAllByText('Kaup')).toHaveLength(2);
  });

  it('shows Noon-style nested peach distance strip and Confirm location pill when far from device', async () => {
    const view = await render(
      <MapDeliveryPanel
        {...baseProps}
        coverage="available"
        disabled={false}
        title="Kurkalu"
        address="Kurkalu, Karnataka, India"
        distance="999+ km"
      />,
    );
    expect(view.getByTestId('map-distance-strip')).toBeTruthy();
    expect(view.getByText('Pin is 999+ km away from your current location')).toBeTruthy();
    expect(view.getByText('Continue')).toBeTruthy();
  });

  it('collapses to a compact skeleton card while panning the map', async () => {
    const view = await render(
      <MapDeliveryPanel
        {...baseProps}
        coverage="available"
        disabled={false}
        panning
        title="Kurkalu"
        address="Kurkalu, Karnataka, India"
        distance="12 km"
      />,
    );
    expect(view.getByTestId('map-card-dragging')).toBeTruthy();
    expect(view.queryByTestId('map-confirm-action')).toBeNull();
    expect(view.queryByTestId('map-distance-strip')).toBeNull();
  });
});

describe('useHomeNotificationPrompt', () => {
  it('persists the flag before asking once when permission is undetermined', async () => {
    let flagWhenCalled: string | null = null;
    mockRegisterNotifications.mockImplementation(async () => {
      flagWhenCalled = await AsyncStorage.getItem(HOME_NOTIFICATION_PROMPT_KEY);
      return 'granted';
    });

    await renderHook(() => useHomeNotificationPrompt(true));
    await waitFor(() => {
      expect(mockRegisterNotifications).toHaveBeenCalledWith(true);
    });
    expect(flagWhenCalled).toBe('1');
  });

  it('does not prompt when already prompted before', async () => {
    await AsyncStorage.setItem(HOME_NOTIFICATION_PROMPT_KEY, '1');
    await renderHook(() => useHomeNotificationPrompt(true));
    await act(async () => {
      await Promise.resolve();
    });
    expect(mockNotificationPermission).not.toHaveBeenCalled();
    expect(mockRegisterNotifications).not.toHaveBeenCalled();
  });

  it('does not call registerNotifications when already denied and marks prompted', async () => {
    mockNotificationPermission.mockResolvedValue('denied');
    await renderHook(() => useHomeNotificationPrompt(true));
    await waitFor(async () => {
      expect(await AsyncStorage.getItem(HOME_NOTIFICATION_PROMPT_KEY)).toBe('1');
    });
    expect(mockRegisterNotifications).not.toHaveBeenCalled();
  });

  it('skips unsupported environments without storing the prompted flag', async () => {
    mockNotificationPermission.mockResolvedValue('unsupported');
    await renderHook(() => useHomeNotificationPrompt(true));
    await waitFor(() => {
      expect(mockNotificationPermission).toHaveBeenCalledTimes(1);
    });
    expect(await AsyncStorage.getItem(HOME_NOTIFICATION_PROMPT_KEY)).toBeNull();
    expect(mockRegisterNotifications).not.toHaveBeenCalled();
  });

  it('waits until enabled becomes true', async () => {
    const hook = await renderHook(({ enabled }: { enabled: boolean }) => useHomeNotificationPrompt(enabled), {
      initialProps: { enabled: false },
    });
    expect(mockNotificationPermission).not.toHaveBeenCalled();
    await hook.rerender({ enabled: true });
    await waitFor(() => {
      expect(mockRegisterNotifications).toHaveBeenCalledWith(true);
    });
  });
});

describe('LocationDistancePill', () => {
  const homeLocation: DeliveryLocation = {
    latitude: 13.2167,
    longitude: 74.7469,
    addressLabel: 'Kaup Main Road',
    city: 'Kaup',
    source: 'manual',
  };

  it('hides when no saved location or location permission is denied', async () => {
    const onPress = jest.fn();
    const emptyView = await render(<LocationDistancePill onPress={onPress} light />);
    expect(emptyView.queryByTestId('home-location-distance-pill')).toBeNull();

    mockSavedLocation = homeLocation;
    mockGetForegroundPermissionsAsync.mockResolvedValue({ status: 'denied' });
    const deniedView = await render(<LocationDistancePill onPress={onPress} light />);
    await waitFor(() => {
      expect(mockGetForegroundPermissionsAsync).toHaveBeenCalled();
    });
    expect(deniedView.queryByTestId('home-location-distance-pill')).toBeNull();
  });

  it('hides when live GPS is within 1 km or inaccurate', async () => {
    mockSavedLocation = homeLocation;
    mockGetLiveDeviceFix.mockReturnValue({
      latitude: 13.217,
      longitude: 74.747,
      accuracy: 10,
      timestamp: Date.now(),
    });
    const nearView = await render(<LocationDistancePill onPress={jest.fn()} light />);
    expect(nearView.queryByTestId('home-location-distance-pill')).toBeNull();

    mockGetLiveDeviceFix.mockReturnValue({
      latitude: 13.3,
      longitude: 74.8,
      accuracy: 120,
      timestamp: Date.now(),
    });
    const coarseView = await render(<LocationDistancePill onPress={jest.fn()} light />);
    expect(coarseView.queryByTestId('home-location-distance-pill')).toBeNull();
  });

  it('shows when >= 1 km away, opens selector on tap, dismisses, and resets on address change', async () => {
    const onPress = jest.fn();
    mockSavedLocation = homeLocation;
    mockGetLiveDeviceFix.mockReturnValue({
      latitude: 13.26,
      longitude: 74.75,
      accuracy: 10,
      timestamp: Date.now(),
    });
    const view = await render(<LocationDistancePill onPress={onPress} light />);
    await waitFor(() => {
      expect(view.getByTestId('home-location-distance-pill')).toBeTruthy();
    });

    await fireEvent.press(view.getByText(/Your address is 4\.8 km away from your location/));
    expect(onPress).toHaveBeenCalledTimes(1);

    await fireEvent.press(view.getByTestId('home-location-distance-dismiss'));
    expect(view.queryByTestId('home-location-distance-pill')).toBeNull();

    mockSavedLocation = { ...homeLocation, latitude: 13.2, longitude: 74.74 };
    await view.rerender(<LocationDistancePill onPress={onPress} light />);
    await waitFor(() => {
      expect(view.getByTestId('home-location-distance-pill')).toBeTruthy();
    });
  });
});
