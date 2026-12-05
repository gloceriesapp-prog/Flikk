// Shared home header, used by BOTH the offline home and the live dashboard so
// it stays identical across shift states. One compact row:
//   left  — ShiftToggle (Offline ⇄ Online)
//   right — SOS siren (confirm, then call emergency), Help (→ Support),
//           avatar (→ Profile)
// Icons here are Lucide (rider-only); the rest of the app stays on Hugeicons.

import { useState } from 'react';
import { Alert, Linking, Pressable, View } from 'react-native';
import { CircleQuestionMark, Siren, UserRound } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppImage as Image } from '../../../components/AppImage';
import { colors } from '../../../theme/tokens';
import { useRiderOrdersStore } from '../../../store/useRiderOrdersStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { useRiderProfile } from '../../profile/useRiderProfile';
import { confirmSos } from '../../../features/safety/confirmSos';
import { BackgroundLocationDisclosure } from '../../../location/BackgroundLocationDisclosure';
import { useBackgroundLocationDisclosure } from '../../../location/useBackgroundLocationDisclosure';
import type { AppStackParamList, AppTabParamList } from '../../../navigation/types';
import { ShiftToggle } from './ShiftToggle';

type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, 'Home'>,
  NativeStackNavigationProp<AppStackParamList>
>;

const BUTTON = 40;
const SOS_BG = '#FDEDE7';
const SOS_ICON = '#E8541E';
const HELP_BG = '#F1F2F4';


export function RiderHomeHeader({ isOnline }: { isOnline: boolean }) {
  const navigation = useNavigation<Nav>();
  const goOnline = useRiderOrdersStore((s) => s.goOnline);
  const goOffline = useRiderOrdersStore((s) => s.goOffline);
  const { data: profile } = useRiderProfile();
  const disclosure = useBackgroundLocationDisclosure();
  const [busy, setBusy] = useState(false);

  // Going online needs location — the store refuses (returns false) without
  // the grant. On refusal, point the rider at Settings (the OS won't
  // re-prompt after a hard denial).
  const handleGoOnline = async () => {
    const online = await goOnline();
    if (online) {
      // Still a foreground tap: offer the background grant behind Play's
      // required disclosure so dispatch keeps seeing the rider.
      void disclosure.maybePrompt();
      return;
    }
    // A suspension refusal swaps the whole app to RiderSuspendedScreen.
    if (!useAuthStore.getState().isSuspended) {
      Alert.alert(
        'Location needed to go online',
        'Gloceries shares your location while online so you receive delivery offers nearby. Enable location access to go online.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open settings', onPress: () => void Linking.openSettings() },
        ]
      );
    }
  };

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (isOnline) await goOffline();
      else await handleGoOnline();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-row items-center justify-between">
      <ShiftToggle isOnline={isOnline} busy={busy} onPress={() => void toggle()} />

      <View className="flex-row items-center gap-3">
        <Pressable
          onPress={confirmSos}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Emergency SOS"
          className="items-center justify-center rounded-full"
          style={({ pressed }) => ({ width: BUTTON, height: BUTTON, backgroundColor: SOS_BG, opacity: pressed ? 0.7 : 1 })}
        >
          <Siren size={21} color={SOS_ICON} strokeWidth={2} />
        </Pressable>

        <Pressable
          onPress={() => navigation.navigate('Support')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Help & support"
          className="items-center justify-center rounded-full"
          style={({ pressed }) => ({ width: BUTTON, height: BUTTON, backgroundColor: HELP_BG, opacity: pressed ? 0.7 : 1 })}
        >
          <CircleQuestionMark size={21} color={colors.ink} strokeWidth={2} />
        </Pressable>

        <Pressable
          onPress={() => navigation.navigate('Profile')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Profile"
          className="items-center justify-center overflow-hidden rounded-full"
          style={({ pressed }) => ({ width: BUTTON, height: BUTTON, backgroundColor: HELP_BG, opacity: pressed ? 0.7 : 1 })}
        >
          {/* Profile photo when the rider has one, otherwise the profile icon. */}
          {profile?.photoUrl ? (
            <Image source={{ uri: profile.photoUrl }} className="h-full w-full" resizeMode="cover" />
          ) : (
            <UserRound size={21} color={colors.ink} strokeWidth={2} />
          )}
        </Pressable>
      </View>

      {disclosure.action ? (
        <BackgroundLocationDisclosure
          action={disclosure.action}
          busy={disclosure.busy}
          onContinue={() => void disclosure.onContinue()}
          onDecline={disclosure.onDecline}
        />
      ) : null}
    </View>
  );
}
