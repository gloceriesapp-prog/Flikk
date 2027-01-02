// Shown below the header whenever the store profile is missing something
// it genuinely needs to operate — store hours (customers/ops need to know
// when you're open) and payout details (UPI or bank — the founder has
// nowhere to send the weekly settlement without one). Real logic, not a cosmetic
// checklist: computed from the same useStoreProfileStore profile every
// other screen reads, so it disappears the instant Settings actually
// saves the missing pieces — no separate "mark as done" flag to drift out
// of sync with reality.
//
// Doesn't hard-block anything (the Open/Closed toggle and order queue
// still work even with this showing) — it's a clear nudge with exactly
// what's missing named, not a wall. A shop owner who's already receiving
// orders through some other channel shouldn't be locked out of this app
// over unset payout details; they should just be told plainly so they fix
// it before the first payout cycle needs it.

import { Pressable, Text } from 'react-native';
import { AlertCircleIcon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import type { StoreProfile } from '../../store-settings/data';


// hasPayoutAccount: undefined while GET /partner/payout-account is still
// loading — never nags about payout details before we actually know.
export function getMissingProfileFields(profile: StoreProfile, hasPayoutAccount?: boolean): string[] {
  const missing: string[] = [];
  if (!profile.openTime.trim() || !profile.closeTime.trim()) missing.push('store hours');
  if (hasPayoutAccount === false) missing.push('payout details');
  return missing;
}

interface Props {
  profile: StoreProfile;
  hasPayoutAccount?: boolean;
  onPress: () => void;
}

export function ProfileSetupBanner({ profile, hasPayoutAccount, onPress }: Props) {
  const missing = getMissingProfileFields(profile, hasPayoutAccount);
  if (missing.length === 0) return null;

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Finish setting up your store"
      accessibilityHint={`Add your ${missing.join(' and ')} in Store settings`}
      className="mx-5 mb-3 min-h-[48px] flex-row items-center gap-2.5 rounded-xl bg-black px-3.5 py-3"
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
      <AppIcon icon={AlertCircleIcon} size={17} color="#FFFFFF" />
      <Text className="min-w-0 flex-1 text-[13px] font-semibold text-white" numberOfLines={1}>Finish setting up your store</Text>
      <AppIcon icon={ArrowRight01Icon} size={16} color="#FFFFFF" />
    </Pressable>
  );
}
