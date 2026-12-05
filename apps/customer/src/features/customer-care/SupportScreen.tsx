import { LocalizedText as Text } from "../language/LocalizedText";
import { translateUI, useLanguageRender } from "../language/translate";
import { useRef, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../navigation/types';
import { useAppConfig, useCopy } from '../../api/appConfig';
import { IconlyHeadphone } from '../../components/icons/iconly';
import { colors } from '../../theme/tokens';
import { CareLayout, CareButton, CareCard } from './components/CareLayout';
import { supportEmailAddress, supportEmailUrl } from './supportEmail';
import { recordIssueReport } from '../store-review/storage';
import { useAuthStore } from '../../store/useAuthStore';

type Props = NativeStackScreenProps<AppStackParamList, 'Support'>;

export function SupportScreen({ navigation, route }: Props) {
  useLanguageRender();
  const { support } = useAppConfig();
  const hours = useCopy('support.hours.text');
  const email = supportEmailAddress(support.email);
  const customerId = useAuthStore(state => state.customerId);
  const [opening, setOpening] = useState(false);
  const lock = useRef(false);

  async function openEmail() {
    if (lock.current) return;
    lock.current = true;
    setOpening(true);
    // An order or payment issue pauses the store-review prompt
    // (features/store-review). Best effort: never blocks the email.
    const { category, target } = route.params ?? {};
    if (customerId && (target || (category && category !== 'general'))) {
      void recordIssueReport(customerId, target?.orderId).catch(() => undefined);
    }
    try {
      await Linking.openURL(supportEmailUrl(email, route.params?.category, route.params?.target));
    } catch {
      Alert.alert('Email app unavailable', `Send your request to ${email} from your preferred email app. Include your order number if your question is about an order.`);
    } finally {
      lock.current = false;
      setOpening(false);
    }
  }

  return (
    <CareLayout allowGuest title={translateUI("ui.7a34ff85344efc72", undefined, "Help & support")} onBack={() => navigation.goBack()}>
      <CareCard>
        <View className="mb-4 h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF3FF]">
          <IconlyHeadphone size={23} color={colors.primary} />
        </View>
        <Text accessibilityRole="header" className="text-[22px] font-bold leading-7 tracking-tight text-ink">
          {translateUI("ui.7b56e0d0b308abe4", undefined, "How can we help?")}</Text>
        <Text className="mt-2 text-[15px] leading-[22px] text-ink/70">
          {translateUI("ui.6c9933c31f099aa6", undefined, "Email us about an order, payment, or your account. For order questions, include your order number.")}</Text>

        <View className="my-5 gap-1.5 rounded-2xl bg-[#F5F6F8] px-4 py-3.5">
          <Text className="text-[13px] font-semibold text-ink/65">{translateUI("ui.86700824f25ee58c", undefined, "Support email")}</Text>
          <Text selectable className="text-base font-semibold text-ink">{email}</Text>
          {hours ? <Text className="text-sm leading-5 text-ink/65">{hours}</Text> : null}
        </View>
        <CareButton label={opening ? translateUI("ui.7532c4db86e091dc", undefined, "Opening email…") : translateUI("ui.403151089cb1cbbd", undefined, "Email support")} onPress={() => void openEmail()} disabled={opening} />
        <Text className="mt-3 text-center text-sm leading-5 text-ink/65">{translateUI("ui.232f2a7e73c477c6", undefined, "Replies arrive in your email inbox.")}</Text>
      </CareCard>

      <Text className="px-1 text-sm leading-5 text-ink/65">{translateUI("ui.3fa137d4458ff7b2", undefined, "Keep your OTP, card PIN, and UPI PIN private.")}</Text>
    </CareLayout>
  );
}
