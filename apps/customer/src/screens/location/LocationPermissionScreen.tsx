import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import { AppImage } from '../../components/AppImage';
import { PrimaryButton } from '../../components/PrimaryButton';
import { getCurrentCoordinates, getInitialLocationSeed, requestLocationPermission } from '../../location/geocoding';
import type { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'LocationPermission'>;
const HERO_IMAGE_URI = 'https://images.gloceries.com/illustrations/location-permission.png';
// Essential onboarding artwork remains visible before a network request finishes.
const HERO_FALLBACK = require('../../../assets/illustrations/location-permission.png');
// Never stall onboarding on a blank screen waiting up to 15s for indoor GPS.
// Open the map quickly and let LocationSearch's live watch keep refining.
const FAST_GPS_SEED_MS = 1_500;

export function LocationPermissionScreen({ navigation }: Props) {
  useLanguageRender();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  // True while this phone has never been asked: explain first, then prompt.
  const [intro, setIntro] = useState(false);
  const requesting = useRef(false);
  const autoRequested = useRef(false);

  const handleAllow = useCallback(async () => {
    if (requesting.current) return;
    requesting.current = true;
    setError(null);
    setLoading(true);
    try {
      const granted = await requestLocationPermission();
      if (!navigation.isFocused()) return;
      if (!granted) {
        navigation.replace('LocationSearch', { skipPermissionPrompt: true });
        return;
      }
      const quickSeed = await getInitialLocationSeed();
      if (!navigation.isFocused()) return;
      if (quickSeed) {
        navigation.replace('LocationSearch', { ...quickSeed, fromGps: true });
        return;
      }
      let seedTimer: ReturnType<typeof setTimeout> | null = null;
      try {
        const coords = await Promise.race([
          getCurrentCoordinates(),
          new Promise<null>((resolve) => {
            seedTimer = setTimeout(() => resolve(null), FAST_GPS_SEED_MS);
          }),
        ]);
        if (!navigation.isFocused()) return;
        navigation.replace('LocationSearch', coords ? { ...coords, fromGps: true } : { fromGps: true });
      } finally {
        if (seedTimer) clearTimeout(seedTimer);
      }
    } catch {
      if (navigation.isFocused()) setError('Couldn’t get a precise GPS fix yet. Move near a window or select your location manually.');
    } finally {
      requesting.current = false;
      if (navigation.isFocused()) setLoading(false);
    }
  }, [navigation]);

  useEffect(() => {
    if (autoRequested.current) return;
    autoRequested.current = true;
    // Already answered (allowed or denied): carry straight on, as no prompt will show.
    void Location.getForegroundPermissionsAsync()
      .then(({ status }) => (status === 'undetermined' ? setIntro(true) : handleAllow()))
      .catch(() => setIntro(true));
  }, [handleAllow]);

  if (!intro && !error) {
    return (
      <View className="flex-1 bg-white">
        <StatusBar style="dark" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-white pt-safe">
      <StatusBar style="dark" />
      <View className="flex-1 bg-white" style={{ minHeight: 160 }}>
        <AppImage
          source={imageFailed ? HERO_FALLBACK : { uri: HERO_IMAGE_URI }}
          placeholder={HERO_FALLBACK}
          placeholderContentFit="contain"
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          accessibilityLabel={translateUI("ui.28ca41af2599a077", undefined, "Find shops near your location")}
          onError={() => setImageFailed(true)}
        />
      </View>
      <View className="bg-white px-6 pb-6 pt-4">
        <Text accessibilityRole="header" className="text-center text-2xl font-bold text-[#181A1B]">{translateUI("ui.9a223a8c488d60d2", undefined, "Find everything nearby")}</Text>
        <Text className="mt-2 text-center text-[15px] font-medium leading-5 text-[#181A1B]/60">
          {translateUI("ui.989a4ec28932d7bf", undefined, "Use your precise location to find nearby stores and place your delivery pin. Your assigned rider uses the confirmed pin to reach you.")}</Text>
        {error && <Text accessibilityLiveRegion="polite" className="mt-3 text-center text-[13px] font-medium text-red-500">{error}</Text>}
        <View className="mt-6 gap-3">
          {/* Before the first prompt there is one button, which always opens it (App Review 5.1.1). */}
          <PrimaryButton label={error ? translateUI("ui.dc9080f6a572140b", undefined, "Use my current location") : translateUI("ui.31fbef162594de01", undefined, "Continue")} onPress={handleAllow} loading={loading} variant="blue" />
          {error && (
            <Pressable accessibilityRole="button" onPress={() => navigation.replace('LocationSearch', { skipPermissionPrompt: true })} className="py-2">
              <Text className="text-center text-[15px] font-semibold text-[#181A1B]/70">{translateUI("ui.db93d00e853bcbd5", undefined, "Choose location manually")}</Text>
            </Pressable>
          )}
        </View>
        <View className="pb-safe" />
      </View>
    </View>
  );
}
