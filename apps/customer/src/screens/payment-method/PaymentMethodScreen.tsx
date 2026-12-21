import { useSendRouteStore } from '../../features/send-route/store';
import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateCopy, translateUI, useLanguageRender } from "../../features/language/translate";
import { PAGE_TITLE_CLASS_NAME } from '../../theme/typography';
import { NetbankingBankPicker } from './components/NetbankingBankPicker';
import type { NetbankingBank } from '../../api/payments';
import { RecoveredPaymentMethods } from './RecoveredPaymentMethods';
import { fetchPaymentPreference, selectPaymentPreference } from '../../api/payments';
import { useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { usesDirectUpiIntent } from '../../payments/upiIntent';
import { useInstalledUpiApps } from '../../payments/useInstalledUpiApps';
import { UpiDiscoveryStatus } from '../../payments/UpiDiscoveryStatus';
import type { AppStackParamList } from '../../navigation/types';
import { PaymentMethodList } from './components/PaymentMethodList';
import type { PaymentMethod } from '../../payments/paymentMethod';
import { usePaymentAvailability } from '../../payments/usePaymentAvailability';
import { cardSdkAvailable } from '../../payments/card/cardPayment';
import { useAuthStore } from '../../store/useAuthStore';
import { AccountPageHeader } from '../../components/AccountPageHeader';
import { IconlyArrowLeft } from '../../components/icons/iconly';
import { IconlyChevronLeft } from '../../components/icons/IconlyChevronLeft';

type Props = NativeStackScreenProps<AppStackParamList, 'PaymentMethod'>;

function CartOrProfilePaymentMethodScreen({ route, navigation }: Props) {
  useLanguageRender();
  const fromProfile = route.params.source === 'profile';
  const fromSend = route.params.source === 'send';
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [bankPickerVisible, setBankPickerVisible] = useState(false);
  const [error, setError] = useState('');
  const selectionSent = useRef(false);
  const customerId = useAuthStore(state => state.customerId);
  const { allowed, directUpiAvailable, loaded: paymentAvailabilityLoaded } = usePaymentAvailability();
  const { apps, loading, error: discoveryError, retry: retryDiscovery } = useInstalledUpiApps();
  const preference = useQuery({ queryKey: ['payment-preference', customerId], queryFn: fetchPaymentPreference, enabled: fromProfile && !!customerId });
  async function select(method: PaymentMethod, bank?: NetbankingBank, contact?: string) {
    if (method === 'netbanking' && !bank) { setBankPickerVisible(true); return; }
    if (saving || (!fromProfile && selectionSent.current)) return;
    if (fromProfile) {
      setSaving(true);
      setError('');
      try {
        const result = await selectPaymentPreference(method);
        queryClient.setQueryData(['payment-preference', customerId], result);
        navigation.goBack();
      } catch { setError('Could not save your payment method. Try again.'); }
      finally { setSaving(false); }
      return;
    }
    if (usesDirectUpiIntent(method) && paymentAvailabilityLoaded && !directUpiAvailable) {
      setError('UPI app payments are unavailable in this test environment. Choose another payment method.');
      return;
    }
    setError('');
    if (!(method === 'cod' ? allowed.cod : allowed.online)) return;
    if (fromSend) {
      const accepted = route.params.sendRevision !== undefined && useSendRouteStore.getState().choosePayment(route.params.sendRevision, {
        method, bank: method === 'netbanking' ? bank : undefined,
        wallet: (method === 'wallet:mobikwik' || method === 'wallet:olamoney') && contact ? { method, contact } : undefined,
      });
      if (!accepted) { setError('Your delivery details changed. Go back and review them.'); return; }
      selectionSent.current = true;
      navigation.goBack();
      return;
    }
    selectionSent.current = true;
    // Selection only: Cart shows the chosen method and owns Place order.
    navigation.popTo('Cart', {
      selectedPaymentMethod: method,
      selectedNetbankingBank: method === 'netbanking' ? bank : undefined,
      selectedWallet: (method === 'wallet:mobikwik' || method === 'wallet:olamoney') && contact ? { method, contact } : undefined,
      // Add New Card goes straight to the card form over the cart.
      ...(method === 'card' && cardSdkAvailable() ? { openAddCard: Date.now() } : {}),
    }, { merge: true });
  }
  return (
    <View className="flex-1 bg-[#F2F2F7]">
      {fromProfile ? (
        <View className="pt-safe">
          <AccountPageHeader title={translateUI("ui.16d26116c2f4536e", undefined, "Payment methods")} backLabel="Back to profile" onBack={() => navigation.goBack()} />
        </View>
      ) : (
        <View className="px-4 pb-2 pt-safe-offset-2">
          <View className="flex-row items-center gap-3">
            <Pressable onPress={() => navigation.goBack()} accessibilityLabel={fromSend ? translateCopy("Back to delivery review") : translateUI("ui.3f1098bd0f498a60", undefined, "Back to cart")} accessibilityRole="button"
              className="h-11 w-11 items-center justify-center rounded-full bg-white">
              <IconlyChevronLeft size={24} color="#111111" />
            </Pressable>
            <View className="min-w-0 flex-1">
              <Text className={`${PAGE_TITLE_CLASS_NAME} text-ink`}>{translateUI("ui.cc31af84fac9352a", undefined, "Choose how to pay")}</Text>
            </View>
          </View>
        </View>
      )}
      <KeyboardAwareScrollView className="flex-1" contentContainerClassName="gap-3 px-4 pb-8 pt-2" bottomOffset={40}>
        {!fromProfile && Platform.OS === 'android' && paymentAvailabilityLoaded && !directUpiAvailable && allowed.online && <Text className="text-sm text-ink/60">{translateUI("ui.46cdcb2a33fa1d31", undefined, "UPI app payments are unavailable in this test environment. Choose another payment method.")}</Text>}
        {fromSend && <Text className="text-sm font-semibold text-ink/60">{translateCopy("Send payments are coming soon. No payment will be taken.")}</Text>}
        {!!error && <Text className="text-red-600">{error}</Text>}
        {saving && <Text className="text-ink/60">{translateUI("ui.36bd69acb2dff3f2", undefined, "Saving your preference…")}</Text>}
        <View pointerEvents={saving ? "none" : "auto"}>
        {allowed.online && <UpiDiscoveryStatus loading={loading} error={discoveryError} count={apps.length} onRetry={() => void retryDiscovery()} />}
            <PaymentMethodList method={fromProfile ? preference.data?.method ?? null : route.params.selectedMethod} upiApps={apps} onSelect={select} onWalletSelect={(method, contact) => void select(method, undefined, contact)} allowed={allowed} />
        </View>
      </KeyboardAwareScrollView>
      <NetbankingBankPicker visible={bankPickerVisible} selectedCode={route.params.selectedNetbankingBank?.code}
        onClose={() => setBankPickerVisible(false)} onSelect={bank => {
          setBankPickerVisible(false);
          void select('netbanking', bank);
        }} />
    </View>
  );
}

export function PaymentMethodScreen(props: Props) {
  useLanguageRender();
  const target = props.route.params.recoveryTarget;
  if (!target) return <CartOrProfilePaymentMethodScreen {...props} />;
  return <View className="flex-1 bg-[#F2F2F7]">
    <View className="flex-row items-center gap-3 px-5 pb-3 pt-safe-offset-2">
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.76c5505ff2e27ef4", undefined, "Back to home")} onPress={() => props.navigation.navigate('Home')}
        className="h-11 w-11 items-center justify-center rounded-full bg-white">
        <IconlyArrowLeft size={22} color="#111111" />
      </Pressable>
      <Text className={`${PAGE_TITLE_CLASS_NAME} text-ink`}>{translateUI("ui.cc31af84fac9352a", undefined, "Choose how to pay")}</Text>
    </View>
    <RecoveredPaymentMethods target={target} navigation={props.navigation} />
  </View>;
}
