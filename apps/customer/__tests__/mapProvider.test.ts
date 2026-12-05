import fs from 'node:fs';
import { Platform, UIManager } from 'react-native';
import { usesGoogleMaps } from '../src/location/mapProvider';

beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

it.each([
  ['ios', true, false, true],
  ['ios', false, true, true],
  ['ios', false, false, false],
  ['android', false, false, true],
  ['web', true, true, false],
] as const)('checks the real Google manager on %s (registered=%s, legacy config=%s)', (os, registered, config, expected) => {
  jest.replaceProperty(Platform, 'OS', os);
  // The Google Fabric name is present even in an Apple-only placeholder build.
  const hasView = jest.spyOn(UIManager, 'hasViewManagerConfig')
    .mockImplementation(name => name === 'RNMapsGoogleMapView' || name === 'AIRGoogleMap' && registered);
  const getView = jest.spyOn(UIManager, 'getViewManagerConfig')
    .mockImplementation(name => name === 'AIRGoogleMap' && config ? { NativeProps: {} } as any : null);
  expect(usesGoogleMaps()).toBe(expected);
  if (os === 'ios') {
    expect(hasView).toHaveBeenCalledWith('AIRGoogleMap');
    expect(hasView).not.toHaveBeenCalledWith('RNMapsGoogleMapView');
    if (!registered) expect(getView).toHaveBeenCalledWith('AIRGoogleMap');
  } else {
    expect(hasView).not.toHaveBeenCalled();
    expect(getView).not.toHaveBeenCalled();
  }
});

it.each([[true, false, true], [false, true, true], [false, false, false]])(
  'keeps dependency overlays compatible with real manager=%s and config=%s', (registered, config, expected) => {
    const source = fs.readFileSync(require.resolve('react-native-maps/src/decorateMapComponent'), 'utf8');
    const expression = source.match(/export const googleMapIsInstalled\s*=([\s\S]*?);/)?.[1];
    expect(expression).toBeTruthy();
    const evaluate = new Function('UIManager', 'getNativeMapName', 'PROVIDER_GOOGLE', `return (${expression});`);
    const manager = {
      hasViewManagerConfig: (name: string) => name === 'RNMapsGoogleMapView' || name === 'AIRGoogleMap' && registered,
      getViewManagerConfig: (name: string) => name === 'AIRGoogleMap' && config ? {} : null,
    };
    expect(evaluate(manager, () => 'AIRGoogleMap', 'google')).toBe(expected);
  },
);
