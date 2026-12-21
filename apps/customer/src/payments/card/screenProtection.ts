import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

// Card-screen protection, on while the Add card screen is open.
// - Android: FLAG_SECURE blocks screenshots and recording and blanks the
//   app in Recents.
// - iOS: expo-screen-capture blocks screenshots (iOS 13+) and recordings
//   (iOS 11+) per Expo's docs; to be confirmed on a real device. The app
//   switcher snapshot is blurred.
// Loaded lazily: builds without the native module (older installs, Expo Go)
// keep working, just without the protection.
type ScreenCapture = typeof import('expo-screen-capture');
const KEY = 'gloceries-add-card';

function load(): ScreenCapture | null {
  // Check for the native side first: requiring the package on a build without
  // it throws while loading, and Metro reports that as fatal even if caught.
  if (!requireOptionalNativeModule('ExpoScreenCapture')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-screen-capture') as ScreenCapture;
  } catch {
    return null;
  }
}

export function protectCardScreen(): () => void {
  const capture = load();
  if (!capture) return () => {};
  void capture.preventScreenCaptureAsync(KEY).catch(() => {});
  if (Platform.OS === 'ios') void capture.enableAppSwitcherProtectionAsync(0.9).catch(() => {});
  return () => {
    void capture.allowScreenCaptureAsync(KEY).catch(() => {});
    if (Platform.OS === 'ios') void capture.disableAppSwitcherProtectionAsync().catch(() => {});
  };
}
