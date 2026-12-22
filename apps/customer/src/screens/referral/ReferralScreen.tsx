import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { ScreenSkeleton } from '../../components/loading/ScreenSkeleton';
import { useAuthStore } from '../../store/useAuthStore';
// Invite friends — reached from Profile's own "Invite Friends" row.
// Tracking only, no credit/discount on either side (backend's routes/
// referrals.ts own note: that would be a loyalty/rewards mechanic,
// explicitly out of scope until MVP validates). Two things this screen
// does: show your own code (GET /referrals/my-code, minted on first
// visit) with a real Share sheet, and let you enter a friend's code
// (POST /referrals/redeem) if you haven't already been referred.

import { useState } from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';
import { Share08Icon, UserAdd01Icon } from '@hugeicons/core-free-icons';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/AppIcon';
import { colors } from '../../theme/tokens';
import { fetchMyInvites, fetchMyReferralCode, redeemReferralCode } from '../../api/referrals';
import { ApiError } from '../../api/client';
import type { AppStackParamList } from '../../navigation/types';
import { AccountPageHeader } from '../../components/AccountPageHeader';

type Props = NativeStackScreenProps<AppStackParamList, 'Referral'>;

export function ReferralScreen({ navigation }: Props) {
  useLanguageRender();
  const customerId = useAuthStore(state => state.customerId);
  const { data: codeData, isLoading: isCodeLoading } = useQuery({
    queryKey: ['referral-code', customerId],
    queryFn: fetchMyReferralCode,
  });
  const { data: invites } = useQuery({ queryKey: ['referral-invites', customerId], queryFn: fetchMyInvites });
  const queryClient = useQueryClient();

  const [enteredCode, setEnteredCode] = useState('');
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState<string | null>(null);
  const [redeemedNow, setRedeemedNow] = useState(false);

  async function handleShare() {
    if (!codeData) return;
    await Share.share({
      message: `Try Gloceries — order from local kirana stores near you. Use my invite code ${codeData.code} when you sign up.`,
    });
  }

  async function handleRedeem() {
    if (!enteredCode.trim() || isRedeeming) return;
    setIsRedeeming(true);
    setRedeemError(null);
    try {
      await redeemReferralCode(enteredCode.trim());
      setRedeemedNow(true);
      setEnteredCode('');
      await queryClient.invalidateQueries({ queryKey: ['referral-invites', customerId] });
    } catch (err) {
      setRedeemError(err instanceof ApiError ? err.message : 'Could not redeem this code.');
    } finally {
      setIsRedeeming(false);
    }
  }

  return (
    <View className="flex-1 bg-[#FAFAFA] pt-safe">
      <StatusBar style="dark" />

      <AccountPageHeader title={translateUI("ui.2614b42d84522691", undefined, "Invite friends")} onBack={() => navigation.goBack()} />

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-4 px-5 pb-safe-offset-6 pt-3">
        <View className="items-center gap-3 rounded-[24px] border border-[#E6E8EC] bg-white px-6 py-8">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-lime-soft">
            <AppIcon icon={UserAdd01Icon} size={24} color={colors.ink} strokeWidth={1.6} />
          </View>
          <Text className="text-center text-[18px] font-bold text-ink">{translateUI("ui.20af602a25f73d17", undefined, "Share Gloceries with a friend")}</Text>
          <Text className="text-center text-[15px] leading-[22px] text-ink/70">{translateUI("ui.f5bc8ad81c5a5655", undefined, "Send them your invite code below.")}</Text>

          {isCodeLoading ? (
            <ScreenSkeleton layout="line" label={translateUI("ui.043ce31140c0eb4f", undefined, "Loading referral code")} />
          ) : (
            <View className="rounded-2xl border border-dashed border-ink/15 bg-[#F5F5F5] px-6 py-3">
              <Text className="text-xl font-bold tracking-[4px] text-ink">{codeData?.code}</Text>
            </View>
          )}

          <Pressable
            accessibilityRole="button"
            onPress={handleShare}
            disabled={!codeData}
            className="mt-2 flex-row items-center gap-2 rounded-full bg-ink px-6 py-3.5 disabled:opacity-40"
          >
            <AppIcon icon={Share08Icon} size={15} color="#fff" />
            <Text className="text-sm font-semibold text-white">{translateUI("ui.a8da10e56a1d7455", undefined, "Share invite")}</Text>
          </Pressable>
        </View>

        {invites && invites.length > 0 && (
          <View className="rounded-[24px] border border-[#E6E8EC] bg-white px-5 py-4">
            <Text className="text-sm font-semibold text-ink">
              {invites.length} {translateUI("ui.ca1a08b5ac3dc156", undefined, " friend")}{invites.length === 1 ? '' : 's'} {translateUI("ui.906332d2b62e6180", undefined, " joined with your code")}</Text>
          </View>
        )}

        <View className="rounded-[24px] border border-[#E6E8EC] bg-white px-5 py-5">
          <Text accessibilityRole="header" className="text-[17px] font-bold text-ink">{translateUI("ui.dbc447bc8f1bd5c2", undefined, "Have an invite code?")}</Text>
          {redeemedNow ? (
            <Text className="mt-2 text-sm font-medium text-success">{translateUI("ui.4e29eb3656d8b9fb", undefined, "Code applied — thanks!")}</Text>
          ) : (
            <>
              <View className="mt-3 flex-row items-center gap-2">
                <TextInput
                  value={enteredCode}
                  onChangeText={(text) => {
                    setEnteredCode(text);
                    setRedeemError(null);
                  }}
                  accessibilityLabel={translateUI("ui.c6a8991eaa527880", undefined, "Invite code")}
                  placeholder={translateUI("ui.ad56c87ece8f24c8", undefined, "Enter code")}
                  placeholderTextColor={`${colors.ink}55`}
                  autoCapitalize="characters"
                  className="flex-1 rounded-full bg-[#F5F5F5] px-4 py-3 text-sm font-medium text-ink"
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={handleRedeem}
                  disabled={!enteredCode.trim() || isRedeeming}
                  className="rounded-full bg-ink px-5 py-3 disabled:opacity-40"
                >
                  <Text className="text-sm font-semibold text-white">{isRedeeming ? '…' : translateUI("ui.31e392d1c0378bec", undefined, "Apply")}</Text>
                </Pressable>
              </View>
              {redeemError && <Text className="mt-2 text-sm text-danger">{redeemError}</Text>}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
