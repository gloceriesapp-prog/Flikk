import { Platform, UIManager } from 'react-native';

export function usesGoogleMaps(): boolean {
  if (Platform.OS === 'android') return true;
  if (Platform.OS !== 'ios') return false;
  // react-native-maps also registers RNMapsGoogleMapView as an empty Fabric
  // placeholder in Apple-only binaries. Its presence does not prove that the
  // Google SDK is installed. Verify the actual Google view manager instead.
  return UIManager.hasViewManagerConfig('AIRGoogleMap')
    || UIManager.getViewManagerConfig('AIRGoogleMap') != null;
}
