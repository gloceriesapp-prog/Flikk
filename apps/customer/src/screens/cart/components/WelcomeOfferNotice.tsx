import { View } from 'react-native';
import { CheckmarkCircle02Icon, GiftIcon, InformationCircleIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import type { CheckoutQuote } from '../../../api/checkout';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { useLanguageRender } from '../../../features/language/translate';
import { cartWelcomeNotice } from '../../../features/welcome-offer/messages';

const LOOK = {
  applied: { icon: CheckmarkCircle02Icon, tint: '#2E9E77' },
  nudge: { icon: GiftIcon, tint: '#155DFC' },
  info: { icon: InformationCircleIcon, tint: '#595E66' },
};

export function WelcomeOfferNotice({ welcome, couponCode }: { welcome: CheckoutQuote['welcome']; couponCode?: string }) {
  useLanguageRender();
  const notice = cartWelcomeNotice(welcome, couponCode);
  if (!notice) return null;
  const { icon, tint } = LOOK[notice.tone];
  return <View testID="cart-welcome-offer" accessible accessibilityLiveRegion="polite" className="flex-row items-center gap-2.5 rounded-2xl bg-white px-4 py-4">
    <View className="h-8 w-8 items-center justify-center rounded-full" style={{ backgroundColor: `${tint}14` }}>
      <AppIcon icon={icon} size={16} color={tint} />
    </View>
    <View className="flex-1">
      <Text className="text-[14px] font-semibold text-ink">{notice.title}</Text>
      {notice.detail ? <Text className="text-[13px] text-ink/65">{notice.detail}</Text> : null}
    </View>
  </View>;
}
