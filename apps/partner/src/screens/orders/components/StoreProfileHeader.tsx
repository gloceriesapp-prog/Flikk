import Svg, { Path } from 'react-native-svg';
import { ProfileIcon } from '../../../components/PartnerIcons';
import { Search01Icon } from '@hugeicons/core-free-icons';
import { Pressable, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AppIcon } from '../../../components/AppIcon';
import { storePinPresentation } from '../../../location/storePin';
import { useStoreProfileStore } from '../../../store/useStoreProfileStore';
import { colors } from '../../../theme/tokens';
import type { StoreProfile } from '../data';

interface Props {
  profile: StoreProfile;
  onToggleOpen: () => void;
  onPressSearch: () => void;
  onPressSettings: () => void;
}

export function StoreProfileHeader({ profile, onToggleOpen, onPressSearch, onPressSettings }: Props) {
  const location = storePinPresentation(profile);
  const togglingOpen = useStoreProfileStore(state => state.togglingOpen);
  const statusError = useStoreProfileStore(state => state.statusError);
  const setAvailability = useStoreProfileStore(state => state.setAvailability);
  const disabled = !profile.id || profile.adminSuspended || togglingOpen;
  const online = profile.isOpen && !profile.adminSuspended;
  const pendingReview = profile.pendingChange?.status === 'pending';
  const statusLabel = !profile.id ? 'Loading…' : togglingOpen ? 'Saving…' : profile.adminSuspended ? 'Suspended' : online ? 'Online' : 'Offline';
  const manualUntil = profile.availabilityOverrideUntil
    ? new Date(profile.availabilityOverrideUntil).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) : null;

  return (
    <View className="bg-white pt-safe">
      <View className="relative gap-2 border-b border-black/10 px-5 pb-3 pt-2">
        <View className="flex-row items-center justify-between">
          <Pressable accessibilityRole="switch" accessibilityLabel="Store online for orders"
            accessibilityValue={{ text: statusLabel }}
            accessibilityState={{ checked: online, disabled, busy: togglingOpen }} disabled={disabled}
            onPress={() => {
              if (disabled) return;
              void Haptics.selectionAsync().catch(() => {});
              onToggleOpen();
            }}
            className="min-h-11 justify-center" style={{ opacity: disabled ? 0.6 : 1 }}>
            <View className="items-center gap-2 rounded-full py-1" style={{
              flexDirection: online ? 'row' : 'row-reverse', paddingLeft: online ? 12 : 4, paddingRight: online ? 4 : 12,
              backgroundColor: online ? colors.online : colors.charcoalRaised,
            }}>
              <Text className="text-[13px] font-semibold text-white">{statusLabel}</Text>
              <View className="h-6 w-6 rounded-full bg-white" />
            </View>
          </Pressable>
          <View className="flex-row items-center gap-2">
            <Pressable onPress={onPressSearch} accessibilityRole="button" accessibilityLabel="Search orders" className="h-11 w-11 items-center justify-center">
              <AppIcon icon={Search01Icon} size={23} color={colors.ink} />
            </Pressable>
            <Pressable onPress={onPressSettings} accessibilityRole="button" accessibilityLabel="Store settings" className="h-11 w-11 items-center justify-center">
              <ProfileIcon size={24} color={colors.ink} />
            </Pressable>
          </View>
        </View>
        <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          style={{ position: 'absolute', right: 30, bottom: -1 }}>
          <Svg width={24} height={12} viewBox="0 0 24 12">
            <Path d="M1 11 L12 1 L23 11" fill="#FFFFFF" stroke={colors.ink} strokeWidth={1.3} strokeLinejoin="round" />
          </Svg>
        </View>
        {manualUntil && (
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Text className="text-[11px] font-medium text-ink/60">Manual until {manualUntil} IST</Text>
            <Pressable onPress={() => void setAvailability('auto')} disabled={disabled} hitSlop={8} accessibilityRole="button" accessibilityLabel="Resume automatic store hours">
              <Text className="text-[11px] font-semibold text-primary">Use store hours</Text>
            </Pressable>
          </View>
        )}
      </View>
      {pendingReview && (
        <View accessibilityRole="alert" className="mx-5 mb-3 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3">
          <Text className="text-[13px] font-medium leading-[18px] text-primary">
            {location.pending ? 'Location update awaiting approval. Customers and riders still use your approved address.' : 'Store updates awaiting approval. Customers still see your approved details.'}
          </Text>
        </View>
      )}
      {statusError && <Text accessibilityRole="alert" className="mx-5 mb-3 text-sm font-medium text-danger">{statusError}</Text>}
      {profile.adminSuspended && (
        <View className="mx-5 mb-4 rounded-2xl bg-red-50 px-4 py-3">
          <Text className="text-sm font-semibold text-danger">Suspended by Gloceries{profile.suspendedReason ? `: ${profile.suspendedReason}` : ''}</Text>
          <Text className="mt-1 text-xs font-medium text-danger">Your store is closed to customers. Contact Gloceries support to reopen.</Text>
        </View>
      )}
    </View>
  );
}
