import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { LanguageSettingsCard } from '../../features/language/LanguageSettingsCard';
import {
  useEffect,
  useState,
  type ComponentType,
} from 'react';

import { ArrowDown01Icon } from '@hugeicons/core-free-icons';

import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';

import { Pressable, ScrollView, Share, View } from 'react-native';

import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import { AccountPageHeader } from '../../components/AccountPageHeader';
import { AppIcon } from '../../components/AppIcon';
import { BrandFooter } from '../../components/BrandFooter';
import {
  IconlyAddUser,
  IconlyArrowRight,
  IconlyHeadphone,
  IconlyIncognito,
  IconlyInfoSquare,
  IconlyLogout,
  IconlyNotification,
  IconlyPinMap,
  IconlySend,
  IconlyStar,
  IconlyWallet,
  type IconlyIconProps,
} from '../../components/icons/iconly';

import { useAuthStore } from '../../store/useAuthStore';

import { AccountDetailsCard } from './components/AccountDetailsCard';
import { ProfileActionsBento } from './components/ProfileActionsBento';
import { RateUsModal } from './components/RateUsModal';

import { useProfile } from './useProfile';

import type { AppStackParamList } from '../../navigation/types';

type Props =
  NativeStackScreenProps<
    AppStackParamList,
    'Profile'
  >;

type ProfileIcon =
  ComponentType<IconlyIconProps>;

interface MenuRowProps {
  icon: ProfileIcon;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  trailingText?: string;
  selector?: boolean;
  showChevron?: boolean;
  showDivider?: boolean;
}

function MenuRow({
  icon: Icon,
  label,
  onPress,
  disabled = false,
  trailingText,
  selector = false,
  showChevron = true,
  showDivider = true,
}: MenuRowProps) {
  useLanguageRender();
  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        disabled={disabled}
        className={`
          flex-row
          items-center
          px-4
          py-3
          active:bg-[#FAFAFA]
          ${disabled
            ? 'opacity-50'
            : ''
          }
        `}
      >
        {/* ICON */}
        <View
          className="
            h-10
            w-10
            items-center
            justify-center
            rounded-[14px]
            bg-[#F5F5F5]
          "
        >
          <Icon size={20} color="#555555" />
        </View>

        {/* LABEL */}
        <Text
          className="
            ml-3.5
            flex-1
            text-[15px]
            font-semibold
            text-[#1C1C1C]
          "
        >
          {label}
        </Text>

        {/* TRAILING VALUE */}
        {trailingText ? (
          <View
            className="
              flex-row
              items-center
              gap-1.5
              rounded-full
              bg-[#F5F5F5]
              px-3
              py-1.5
            "
          >
            <Text
              className="
                text-[11.5px]
                font-semibold
                text-black/50
              "
            >
              {trailingText}
            </Text>

            {selector && (
              <AppIcon
                icon={ArrowDown01Icon}
                size={12}
                color="#888888"
                strokeWidth={2}
              />
            )}
          </View>
        ) : showChevron ? (
          <View
            className="
              h-8
              w-8
              items-center
              justify-center
              rounded-full
              bg-[#F7F7F7]
            "
          >
            <IconlyArrowRight size={16} color="#777777" />
          </View>
        ) : null}
      </Pressable>

      {showDivider && (
        <View
          className="
            ml-[68px]
            h-px
            bg-black/[0.05]
          "
        />
      )}
    </>
  );
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  useLanguageRender();
  return (
    <View
      className="
        overflow-hidden
        rounded-[26px]
        border
        border-[#EAEAEA]
        bg-white
      "
    >
      {/* TITLE INSIDE CARD */}
      <View
        className="
          px-4
          pb-2
          pt-4
        "
      >
        <Text
          accessibilityRole="header"
          className="
            text-[17px]
            font-bold
            tracking-[-0.2px]
            text-[#1C1C1C]
          "
        >
          {title}
        </Text>
      </View>

      {children}
    </View>
  );
}

export function ProfileScreen({
  navigation,
}: Props) {
  useLanguageRender();
  const accessToken =
    useAuthStore(
      (state) => state.accessToken,
    );

  const exitGuestMode =
    useAuthStore(
      (state) => state.exitGuestMode,
    );

  const clearSession =
    useAuthStore(
      (state) => state.clear,
    );

  const {
    data: profile,
  } = useProfile();

  const [
    isLoggingOut,
    setIsLoggingOut,
  ] = useState(false);

  const [
    isRateModalOpen,
    setIsRateModalOpen,
  ] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);

    try { await clearSession(); }
    catch { /* RootNavigator displays the persistent sign-out retry gate. */ }
    finally { setIsLoggingOut(false); }
  }

  function handleShare() {
    Share.share({
      get message() { return translateUI("ui.f169e6a53063b29a", undefined, "Ordering from local stores near you, delivered fast — check out Gloceries."); },
    });
  }

  useEffect(() => {
    if (!accessToken) {
      exitGuestMode();
    }
  }, [
    accessToken,
    exitGuestMode,
  ]);

  if (!accessToken) {
    return null;
  }

  return (
    <View
      className="
        flex-1
        bg-[#F4F4F4]
        pt-safe
      "
    >
      <StatusBar style="dark" />

      <AccountPageHeader title={translateUI("ui.ad0187add790ff17", undefined, "My Account")} onBack={() => navigation.goBack()} />

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerClassName="
          gap-4
          px-5
          pb-16
          pt-2
        "
      >
        {/* ACCOUNT */}
        {profile && (
          <View
            className="
      overflow-hidden
      rounded-[26px]
      border
      border-[#EAEAEA]
      bg-white
    "
          >
            <AccountDetailsCard profile={profile} />
          </View>
        )}

        {/* QUICK ACCESS — NO HEADING */}
        <ProfileActionsBento
          onMyOrders={() =>
            navigation.navigate(
              'Purchase',
            )
          }
          onWishlist={() =>
            navigation.navigate(
              'Wishlist',
            )
          }
          onSupport={() => navigation.navigate('Support')}
          onRefunds={() => navigation.navigate('MyRefunds')}
        />

        {/* PREFERENCES */}
        <LanguageSettingsCard />
        <SectionCard title={translateUI("ui.66962f72a0888373", undefined, "Preferences")}>
          <MenuRow
            icon={IconlyPinMap}
            label={translateUI("ui.27db4020e357c76e", undefined, "Address Book")}
            onPress={() =>
              navigation.navigate(
                'AddressList',
              )
            }
          />

          <MenuRow
            icon={IconlyWallet}
            label={translateUI("ui.9f4e2cbe3be2681b", undefined, "Payment Methods")}
            onPress={() => navigation.navigate('PaymentMethod', { selectedMethod: null, source: 'profile' })}
          />

          <MenuRow
            icon={IconlyNotification}
            label={translateUI("ui.788011833a5a0f22", undefined, "Notifications")}
            showDivider={false}
            onPress={() => navigation.navigate('Notifications')}
          />
        </SectionCard>

        {/* GLOCERIES + SUPPORT */}
        <SectionCard title={translateUI("ui.190619f042e282ae", undefined, "Gloceries & support")}>
          <MenuRow
            icon={IconlySend}
            label={translateUI("ui.2c4722b6ede3fc3b", undefined, "Share Gloceries")}
            onPress={handleShare}
          />

          <MenuRow
            icon={IconlyAddUser}
            label={translateUI("ui.30461cbde12ae2de", undefined, "Invite Friends")}
            onPress={() =>
              navigation.navigate(
                'Referral',
              )
            }
          />

          <MenuRow
            icon={IconlyStar}
            label={translateUI("ui.815e6d9568c34f99", undefined, "Rate Gloceries")}
            onPress={() =>
              setIsRateModalOpen(
                true,
              )
            }
          />

          <MenuRow
            icon={IconlyHeadphone}
            label={translateUI("ui.1f8ecc2426e4040e", undefined, "Help & Support")}
            onPress={() => navigation.navigate('Support')}
          />

          <MenuRow
            icon={IconlyIncognito}
            label={translateUI("ui.58a75c5df33fe436", undefined, "Account Privacy")}
            onPress={() => navigation.navigate('AccountPrivacy')}
          />

          <MenuRow
            icon={IconlyInfoSquare}
            label={translateUI("ui.c8da5e52e44530f2", undefined, "About Gloceries")}
            onPress={() => navigation.navigate('AboutGloceries')}
          />

          {/* LOGOUT — SAME CARD, SAME NEUTRAL STYLE */}
          <MenuRow
            icon={IconlyLogout}
            label={
              isLoggingOut
                ? translateUI("ui.5a79edda3e34d40e", undefined, "Logging out…")
                : translateUI("ui.49616145514e9abf", undefined, "Log out")
            }
            onPress={handleLogout}
            disabled={isLoggingOut}
            showChevron={false}
            showDivider={false}
          />
        </SectionCard>

        <BrandFooter variant="compact" />
      </ScrollView>

      {/* RATE US */}
      <RateUsModal
        visible={isRateModalOpen}
        onClose={() =>
          setIsRateModalOpen(
            false,
          )
        }
      />


    </View>
  );
}