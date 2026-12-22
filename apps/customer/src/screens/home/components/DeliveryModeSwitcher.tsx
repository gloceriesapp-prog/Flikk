import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Manual delivery-update reveal is paused; automatic notices remain enabled.
// import { useHeaderDeliveryStatus } from './headerDeliveryStatus';
// Right side of the header row, next to LocationSelector — one pill
// (GlassView, real iOS 26 Liquid Glass via expo-glass-effect, falls back
// to a plain translucent View on Android/web since the library's own
// fallback is an unstyled View) holding Wishlist on the left and Profile
// on the right. The search row stays free for a full-width search bar.
//
// The person icon navigates to ProfileScreen (screens/profile/), a real
// account + settings screen.
//
// colorScheme follows `light`: the header is a light pastel gradient now
// (categoryHeaderGradients.ts), so light glass + ink icon. The Android/web
// fallback (GlassView renders a plain View there) gets a matching
// translucent background + soft border.

import { HeartIcon, UserIcon } from '@hugeicons/core-free-icons';
import { GlassView } from 'expo-glass-effect';
import { Platform, Pressable, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AppIcon } from '../../../components/AppIcon';
import { colors } from '../../../theme/tokens';
import type { AppStackParamList } from '../../../navigation/types';
// import { SparklesIcon } from '@hugeicons/core-free-icons';
// import { useIsOutsideOperatingHours } from '../../../utils/useOperatingHours';
// import { useHomeReveal } from './HomeReveal';

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    padding: 2,
    flexShrink: 0,
    // The native blur layer under GlassView renders past its own
    // borderRadius unless explicitly clipped — without this it shows as
    // a rectangular tinted halo around the rounded pill instead of a
    // clean rounded edge.
    overflow: 'hidden',
  },
});

export function DeliveryModeSwitcher({ light = false, showWishlist = true }: { light?: boolean; showWishlist?: boolean }) {
  useLanguageRender();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();

  // const reveal = useHomeReveal();
  // const closed = useIsOutsideOperatingHours();
  // const status = useHeaderDeliveryStatus();
  // const highDemand = status === 'high_demand' || status === 'rain_and_demand';
  // const rain = status === 'rain' || status === 'rain_and_demand';
  const iconColor = light ? colors.ink : '#FFFFFFCC';

  // Keep the original 48px circular profile footprint with a white surface.
  if (!showWishlist) {
    return <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.d696a35bdd1883da", undefined, "Profile")}
      onPress={() => navigation.navigate('Profile')}
      className="h-12 w-12 items-center justify-center rounded-full bg-white active:opacity-80"
      style={{ shadowColor: '#101C10', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 }}>
      <AppIcon icon={UserIcon} size={22} color={colors.ink} strokeWidth={1.8} />
    </Pressable>;
  }

  return (
    // GlassView is a native module like LinearGradient elsewhere in this
    // header (see top-header/AppTopHeader.tsx's own note) — className is silently
    // ignored on it, layout has to go through style instead.
    <GlassView
      glassEffectStyle="regular"
      isInteractive
      colorScheme={light ? 'light' : 'dark'}
      style={[
        styles.pill,
        Platform.OS !== 'ios' &&
          (light
            ? { backgroundColor: 'rgba(255,255,255,0.45)', borderWidth: 1, borderColor: 'rgba(16,28,16,0.12)' }
            : { backgroundColor: 'rgba(20,20,20,0.35)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' }),
      ]}
    >
      {showWishlist && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translateUI("ui.edc279c643e5b7bb", undefined, "Wishlist")}
          className="h-11 w-11 items-center justify-center active:opacity-70"
          onPress={() => navigation.navigate('Wishlist')}
        >
          <AppIcon icon={HeartIcon} size={22} color={iconColor} strokeWidth={1.8} />
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={translateUI("ui.d696a35bdd1883da", undefined, "Profile")}
        className="h-11 w-11 items-center justify-center active:opacity-70"
        onPress={() => navigation.navigate('Profile')}
      >
        <AppIcon icon={UserIcon} size={22} color={iconColor} strokeWidth={1.8} />
      </Pressable>
      {/* Paused: tap-to-reopen delivery notice.
      {!closed && (highDemand || rain) && <Pressable
        accessibilityRole="button"
        accessibilityLabel="Delivery update"
        className="h-11 w-11 items-center justify-center active:opacity-70"
        onPress={reveal}
      >
        <AppIcon icon={SparklesIcon} size={19} color={iconColor} strokeWidth={1.8} />
      </Pressable>}
      */}
    </GlassView>
  );
}
