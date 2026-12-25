import { useEffect, useState, type ComponentType } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../features/language/translate';
import { LanguageSettingsCard } from '../../features/language/LanguageSettingsCard';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { AccountPageHeader } from '../../components/AccountPageHeader';
import { ProfileFooter } from './components/ProfileFooter';
import {
  IconlyAddUser,
  IconlyArrowRight,
  IconlyHeadphone,
  IconlyHeart,
  IconlyIncognito,
  IconlyInfoSquare,
  IconlyNotification,
  IconlyPinMap,
  IconlySend,
  IconlyStar,
  IconlyWallet,
  type IconlyIconProps,
} from '../../components/icons/iconly';
import { APP_FONT } from '../../theme/fonts';
import { useAuthStore } from '../../store/useAuthStore';
import { AccountDetailsCard } from './components/AccountDetailsCard';
import { ProfileActionsBento } from './components/ProfileActionsBento';
import { RateUsModal } from './components/RateUsModal';
import { useProfile } from './useProfile';
import type { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'Profile'>;
type ProfileIcon = ComponentType<IconlyIconProps>;

const CANVAS = '#F0F0F5';
const INK = '#1C1F26';
const SECTION_TITLE = '#7B7F88';
const CHEVRON = '#A0A4AC';

interface MenuRowProps {
  icon: ProfileIcon;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  showChevron?: boolean;
  showDivider?: boolean;
}

function MenuRow({
  icon: Icon,
  label,
  onPress,
  disabled = false,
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
        style={[styles.menuRow, disabled && styles.menuRowDisabled]}
        className="active:bg-[#F7F7FA]"
      >
        <View style={styles.menuIconWrap}>
          <Icon size={22} color={INK} />
        </View>
        <Text style={styles.menuLabel} numberOfLines={1}>
          {label}
        </Text>
        {showChevron ? <IconlyArrowRight size={16} color={CHEVRON} /> : null}
      </Pressable>
      {showDivider ? <View style={styles.divider} /> : null}
    </>
  );
}

function SectionGroup({ title, children }: { title: string; children: React.ReactNode }) {
  useLanguageRender();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

export function ProfileScreen({ navigation }: Props) {
  useLanguageRender();
  const accessToken = useAuthStore((state) => state.accessToken);
  const exitGuestMode = useAuthStore((state) => state.exitGuestMode);
  const clearSession = useAuthStore((state) => state.clear);
  const { data: profile } = useProfile();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isRateModalOpen, setIsRateModalOpen] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await clearSession();
    } catch {
      /* RootNavigator displays the persistent sign-out retry gate. */
    } finally {
      setIsLoggingOut(false);
    }
  }

  function handleShare() {
    Share.share({
      get message() {
        return translateUI(
          'ui.f169e6a53063b29a',
          undefined,
          'Ordering from local stores near you, delivered fast — check out Gloceries.',
        );
      },
    });
  }

  useEffect(() => {
    if (!accessToken) {
      exitGuestMode();
    }
  }, [accessToken, exitGuestMode]);

  if (!accessToken) return null;

  return (
    <View style={styles.screen} className="pt-safe">
      <StatusBar style="dark" />

      <AccountPageHeader
        title={translateUI('ui.ad0187add790ff17', undefined, 'My Account')}
        onBack={() => navigation.goBack()}
        align="left"
      />

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {profile ? (
          <AccountDetailsCard
            profile={profile}
            onAddAddress={() => navigation.navigate('AddressList')}
          />
        ) : null}

        <ProfileActionsBento
          onMyOrders={() => navigation.navigate('Purchase')}
          onRefunds={() => navigation.navigate('MyRefunds')}
        />

        <SectionGroup title={translateUI('ui.ad0187add790ff17', undefined, 'My Account')}>
          <MenuRow
            icon={IconlyPinMap}
            label={translateUI('ui.27db4020e357c76e', undefined, 'Address Book')}
            onPress={() => navigation.navigate('AddressList')}
          />
          <MenuRow
            icon={IconlyWallet}
            label={translateUI('ui.9f4e2cbe3be2681b', undefined, 'Payment Methods')}
            onPress={() =>
              navigation.navigate('PaymentMethod', { selectedMethod: null, source: 'profile' })
            }
          />
          <MenuRow
            icon={IconlyHeart}
            label={translateUI('ui.edc279c643e5b7bb', undefined, 'Wishlist')}
            onPress={() => navigation.navigate('Wishlist')}
          />
          <MenuRow
            icon={IconlyNotification}
            label={translateUI('ui.788011833a5a0f22', undefined, 'Notifications')}
            onPress={() => navigation.navigate('Notifications')}
          />
          <MenuRow
            icon={IconlyAddUser}
            label={translateUI('ui.30461cbde12ae2de', undefined, 'Invite Friends')}
            onPress={() => navigation.navigate('Referral')}
            showDivider={false}
          />
        </SectionGroup>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>
            Settings
          </Text>
          <LanguageSettingsCard embedded />
        </View>

        <SectionGroup title={translateUI('ui.190619f042e282ae', undefined, 'Gloceries & support')}>
          <MenuRow
            icon={IconlyHeadphone}
            label={translateUI('ui.1f8ecc2426e4040e', undefined, 'Help & Support')}
            onPress={() => navigation.navigate('Support')}
          />
          <MenuRow
            icon={IconlySend}
            label={translateUI('ui.2c4722b6ede3fc3b', undefined, 'Share Gloceries')}
            onPress={handleShare}
          />
          <MenuRow
            icon={IconlyStar}
            label={translateUI('ui.815e6d9568c34f99', undefined, 'Rate Gloceries')}
            onPress={() => setIsRateModalOpen(true)}
          />
          <MenuRow
            icon={IconlyIncognito}
            label={translateUI('ui.58a75c5df33fe436', undefined, 'Account Privacy')}
            onPress={() => navigation.navigate('AccountPrivacy')}
          />
          <MenuRow
            icon={IconlyInfoSquare}
            label={translateUI('ui.c8da5e52e44530f2', undefined, 'About Gloceries')}
            onPress={() => navigation.navigate('AboutGloceries')}
            showDivider={false}
          />
        </SectionGroup>

        <View style={styles.dashes} />

        <Pressable accessibilityRole="button" onPress={handleLogout} disabled={isLoggingOut}
          style={[styles.signOut, isLoggingOut && styles.menuRowDisabled]} className="active:bg-[#F7F7FA]">
          <Text style={styles.signOutText}>
            {isLoggingOut
              ? translateUI('ui.5a79edda3e34d40e', undefined, 'Logging out…')
              : translateUI('ui.49616145514e9abf', undefined, 'Log out')}
          </Text>
        </Pressable>

        <ProfileFooter onRefundPolicy={() => navigation.navigate('RefundPolicy')} />
      </ScrollView>


      <RateUsModal visible={isRateModalOpen} onClose={() => setIsRateModalOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: CANVAS,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 48,
    gap: 18,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontFamily: APP_FONT.semibold,
    fontSize: 16,
    lineHeight: 21,
    letterSpacing: -0.1,
    color: SECTION_TITLE,
    paddingHorizontal: 4,
    includeFontPadding: false,
  },
  sectionCard: {
    overflow: 'hidden',
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
  },
  menuRow: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  menuRowDisabled: {
    opacity: 0.5,
  },
  menuIconWrap: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuLabel: {
    flex: 1,
    fontFamily: APP_FONT.semibold,
    fontSize: 16,
    lineHeight: 21,
    color: INK,
    includeFontPadding: false,
  },
  divider: {
    marginLeft: 54,
    marginRight: 16,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#EBEBEF',
  },
  dashes: { marginHorizontal: 4, borderTopWidth: 1, borderStyle: 'dashed', borderColor: '#D4D6DB' },
  signOut: { minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: '#FFFFFF' },
  signOutText: { fontFamily: APP_FONT.semibold, fontSize: 16, color: INK },
});
