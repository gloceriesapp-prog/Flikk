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

// Read-only distance hint under Home's address bar. Never prompts for location
// permission and never runs a continuous GPS watch on Home.
export function LocationDistancePill({ onPress, light = false }: Props) {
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

  const pillStyle = light ? styles.pillLight : styles.pillDark;
  const textStyle = light ? styles.textLight : styles.textDark;
  const iconColor = light ? '#92400E' : '#FFFFFF';
  const copy = translateUI('home.location.farAway', undefined, 'You seem far away from this location');

  return (
    <View testID="home-location-distance-pill" style={[styles.pill, pillStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy}
        onPress={onPress}
        hitSlop={4}
        style={styles.messageButton}
      >
        <Text numberOfLines={1} style={[styles.text, textStyle]}>{copy}</Text>
      </Pressable>
      <Pressable
        testID="home-location-distance-dismiss"
        accessibilityRole="button"
        accessibilityLabel={translateUI('home.location.dismissFarAway', undefined, 'Dismiss location warning')}
        hitSlop={8}
        onPress={() => setDismissedKey(locationKey)}
        style={styles.dismissButton}
      >
        <AppIcon icon={Cancel01Icon} size={13} color={iconColor} strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingVertical: 3,
    paddingLeft: 10,
    paddingRight: 6,
  },
  pillLight: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  pillDark: {
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderColor: 'rgba(255,255,255,0.22)',
  },
  messageButton: {
    flexShrink: 1,
  },
  text: {
    fontFamily: APP_FONT.medium,
    fontSize: 11,
    lineHeight: 14,
  },
  textLight: {
    color: '#92400E',
  },
  textDark: {
    color: '#FFFFFF',
  },
  dismissButton: {
    padding: 2,
  },
});
