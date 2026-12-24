import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI } from '../../../features/language/translate';
import { getLiveDeviceFix, rememberDeviceFix } from '../../../location/deviceLocation';
import type { RawFix } from '../../../location/locationFilter';
import { useLocationStore } from '../../../store/useLocationStore';
import { APP_FONT } from '../../../theme/fonts';
import { withDeadline } from '../../../utils/deadline';
import { reliableAddressDistanceKm } from '../../location/selection/savedAddressDistance';

const FIX_DEADLINE_MS = 8_000;

interface Props {
  onPress: () => void;
  light?: boolean;
}

// Read-only full-width distance banner under Home's delivery address. Never
// prompts for location permission and never runs a continuous GPS watch.
export function LocationDistancePill({ onPress }: Props) {
  const location = useLocationStore((s) => s.location);
  const locationKey = location ? `${location.latitude},${location.longitude}` : null;
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [sample, setSample] = useState<{ fix: RawFix | null; now: number }>(() => ({ fix: null, now: 0 }));

  useEffect(() => {
    if (!location) return;
    let active = true;

    async function checkDistance() {
      const cached = getLiveDeviceFix();
      if (cached) {
        if (active) setSample({ fix: cached, now: Date.now() });
        return;
      }
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (!active || permission.status !== 'granted') {
          if (active) setSample({ fix: null, now: Date.now() });
          return;
        }
        const position = await withDeadline(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
          FIX_DEADLINE_MS,
        );
        if (!active) return;
        const fix: RawFix = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed,
          timestamp: position.timestamp,
        };
        rememberDeviceFix(fix);
        setSample({ fix, now: Date.now() });
      } catch {
        if (active) setSample({ fix: null, now: Date.now() });
      }
    }

    void checkDistance();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void checkDistance();
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [location, locationKey]);

  if (!location || !locationKey || dismissedKey === locationKey) return null;
  const km = reliableAddressDistanceKm(location, sample.fix, sample.now);
  if (km === undefined) return null;

  const distanceText = `${km >= 10 ? Math.round(km) : Number(km.toFixed(1))} km`;
  const copy = translateUI(
    'home.location.farAwayDistance',
    { distance: distanceText },
    'Your address is {distance} away from your location',
  );

  return (
    <View testID="home-location-distance-pill" style={styles.wrap}>
      <View pointerEvents="none" accessible={false} style={styles.notch} />
      <View style={styles.banner}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy}
          onPress={onPress}
          hitSlop={4}
          style={styles.messageButton}
        >
          <Text numberOfLines={1} style={styles.text}>{copy}</Text>
        </Pressable>
        <Pressable
          testID="home-location-distance-dismiss"
          accessibilityRole="button"
          accessibilityLabel={translateUI('home.location.dismissFarAway', undefined, 'Dismiss location warning')}
          hitSlop={10}
          onPress={() => setDismissedKey(locationKey)}
          style={styles.dismissButton}
        >
          <AppIcon icon={Cancel01Icon} size={18} color="#9A5B13" strokeWidth={2} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    marginTop: 4,
  },
  notch: {
    width: 0,
    height: 0,
    marginLeft: 20,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderBottomWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#FFF5E4',
  },
  banner: {
    width: '100%',
    backgroundColor: '#FFF5E4',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  messageButton: {
    flex: 1,
    minWidth: 0,
  },
  text: {
    fontFamily: APP_FONT.medium,
    fontSize: 14,
    lineHeight: 19,
    color: '#A16207',
  },
  dismissButton: {
    flexShrink: 0,
    padding: 2,
  },
});
