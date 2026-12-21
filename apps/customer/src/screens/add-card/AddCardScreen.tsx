import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../features/language/translate';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, Pressable, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { IconlyArrowLeft } from '../../components/icons/iconly';
import { PAGE_TITLE_CLASS_NAME } from '../../theme/typography';
import { verifyPayment } from '../../api/payments';
import { useAuthStore } from '../../store/useAuthStore';
import { beginCheckoutFlow } from '../../features/checkout-recovery/checkoutActivity';
import type { AppStackParamList } from '../../navigation/types';
import {
  cardErrors, cvvLength, detectNetwork, formatCardNumber, formatExpiry, isCardValid, maxNumberLength,
  NETWORK_LABEL, normalizeName, digitsOnly, type CardFields,
} from '../../payments/card/cardValidation';
import { CardPaymentError, isCardRelatedFailure, MIN_SECONDS_TO_PAY, payWithCard, secondsLeftToPay } from '../../payments/card/cardPayment';
import { protectCardScreen } from '../../payments/card/screenProtection';

type Props = NativeStackScreenProps<AppStackParamList, 'AddCard'>;
type Field = keyof CardFields;

const GREEN = '#1E5B33';
const EMPTY: CardFields = { number: '', expiry: '', cvv: '', name: '' };

// Our own card form for an already-reserved order. Card values live only in
// this component's state, go straight to the native Razorpay SDK, and are
// cleared on background (CVV) and when the screen closes (all). Razorpay and
// the bank show the OTP / 3-D Secure page; we never handle an OTP.
export function AddCardScreen({ route, navigation }: Props) {
  useLanguageRender();
  const { cardOrder, target, ...processing } = route.params;
  const [card, setCard] = useState<CardFields>(EMPTY);
  const [touched, setTouched] = useState<Record<Field, boolean>>({ number: false, expiry: false, cvv: false, name: false });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [cvvHelp, setCvvHelp] = useState(false);
  const paying = useRef(false);
  const [epoch] = useState(() => useAuthStore.getState().sessionEpoch);

  useEffect(() => protectCardScreen(), []);
  useEffect(() => {
    // The CVV never outlives a trip to the background.
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') setCard(current => ({ ...current, cvv: '' }));
    });
    return () => { sub.remove(); setCard(EMPTY); };
  }, []);

  const network = detectNetwork(card.number);
  const errors = cardErrors(card);
  const valid = isCardValid(card);
  const cvvMax = cvvLength(network);
  const show = (field: Field) => (touched[field] ? errors[field] : null);

  // Leaving keeps the reserved order: recovery offers retry, COD or cancel.
  const leave = () => navigation.replace('PaymentRecovery', { target });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (!paying.current) leave(); return true; });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function update(field: Field, value: string) {
    setFailure('');
    setCard(current => {
      if (field === 'number') {
        const next = formatCardNumber(value);
        if (digitsOnly(next).length >= maxNumberLength(next)) setTouched(t => ({ ...t, number: true }));
        return { ...current, number: next, cvv: current.cvv.slice(0, cvvLength(detectNetwork(next))) };
      }
      if (field === 'expiry') {
        const next = formatExpiry(value, current.expiry);
        if (next.length === 5) setTouched(t => ({ ...t, expiry: true }));
        return { ...current, expiry: next };
      }
      if (field === 'cvv') {
        const next = digitsOnly(value).slice(0, cvvLength(detectNetwork(current.number)));
        if (next.length === cvvLength(detectNetwork(current.number))) setTouched(t => ({ ...t, cvv: true }));
        return { ...current, cvv: next };
      }
      return { ...current, name: normalizeName(value) };
    });
  }

  async function proceed() {
    if (paying.current) return;
    setTouched({ number: true, expiry: true, cvv: true, name: true });
    if (!isCardValid(card)) return;
    if (secondsLeftToPay(cardOrder) < MIN_SECONDS_TO_PAY) {
      Alert.alert('Not enough time to pay', 'This checkout is about to close. Review your order to pay again or switch to cash on delivery.',
        [{ text: 'Review order', onPress: leave }]);
      return;
    }
    paying.current = true;
    setBusy(true);
    setFailure('');
    const endFlow = beginCheckoutFlow();
    const owner = () => useAuthStore.getState().sessionEpoch === epoch;
    try {
      const result = await payWithCard(cardOrder, card);
      setCard(EMPTY);
      if (!owner()) return;
      // The callback is only evidence; PaymentProcessing waits for the
      // backend to confirm the captured payment before showing the order.
      await verifyPayment(target, result).catch(() => null);
      if (owner()) navigation.replace('PaymentProcessing', { ...processing, target, appName: 'your card' });
    } catch (error) {
      if (!owner()) return;
      if (!(error instanceof CardPaymentError)) {
        // Unclear outcome (e.g. a malformed success): check the same order, never pay again.
        navigation.replace('PaymentProcessing', { ...processing, target, appName: 'your card' });
        return;
      }
      setCard(current => (isCardRelatedFailure(error.reason) ? { ...EMPTY, name: current.name } : { ...current, cvv: '' }));
      setTouched({ number: false, expiry: false, cvv: false, name: false });
      setFailure(error.cancelled
        ? translateUI('card.cancelled', undefined, 'Payment cancelled. Try again or choose another method.')
        : translateUI('card.failed', undefined, 'Payment failed. Try again or choose another method.'));
    } finally {
      endFlow();
      paying.current = false;
      setBusy(false);
    }
  }

  const amount = processing.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const input = 'h-12 rounded-xl border bg-white px-4 text-[16px] text-ink';
  const border = (field: Field) => (show(field) ? 'border-red-500' : 'border-black/10');

  return <View className="flex-1 bg-[#F2F2F7]">
    <View className="flex-row items-center gap-3 px-5 pb-3 pt-safe-offset-2">
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI('card.back', undefined, 'Back to payment options')} disabled={busy}
        onPress={leave} className="h-11 w-11 items-center justify-center rounded-full bg-white">
        <IconlyArrowLeft size={22} color="#111111" />
      </Pressable>
      <View>
        <Text className={`${PAGE_TITLE_CLASS_NAME} text-ink`}>{translateUI('card.title', undefined, 'Add card')}</Text>
        <Text className="text-sm text-ink/60">{translateUI('card.payAmount', { value1: amount }, 'Pay ₹{value1}')}</Text>
      </View>
    </View>

    <KeyboardAwareScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pb-8 pt-2" bottomOffset={24} keyboardShouldPersistTaps="handled">
      <View className="gap-4 rounded-3xl bg-white p-5">
        <View className="gap-1.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold text-ink">{translateUI('card.number', undefined, 'Card number')}</Text>
            {network && <Text accessibilityLabel={NETWORK_LABEL[network]} className="rounded-md bg-[#F2F2F7] px-2 py-0.5 text-xs font-bold text-ink">{NETWORK_LABEL[network].toUpperCase()}</Text>}
          </View>
          <TextInput value={card.number} onChangeText={v => update('number', v)} onBlur={() => setTouched(t => ({ ...t, number: true }))}
            keyboardType="number-pad" textContentType="creditCardNumber" autoComplete="cc-number" autoCorrect={false} editable={!busy}
            placeholder="0000 0000 0000 0000" placeholderTextColor="#9CA3AF" maxLength={23} accessibilityLabel="Card number"
            className={`${input} ${border('number')} tabular-nums`} />
          {show('number') && <Text accessibilityLiveRegion="polite" className="text-xs text-red-600">{show('number')}</Text>}
        </View>

        <View className="flex-row gap-3">
          <View className="flex-1 gap-1.5">
            <Text className="text-sm font-semibold text-ink">{translateUI('card.expiry', undefined, 'Expiry (MM/YY)')}</Text>
            <TextInput value={card.expiry} onChangeText={v => update('expiry', v)} onBlur={() => setTouched(t => ({ ...t, expiry: true }))}
              keyboardType="number-pad" autoComplete="cc-exp" textContentType="none" autoCorrect={false} editable={!busy}
              placeholder="MM/YY" placeholderTextColor="#9CA3AF" maxLength={5} accessibilityLabel="Expiry date"
              className={`${input} ${border('expiry')}`} />
            {show('expiry') && <Text accessibilityLiveRegion="polite" className="text-xs text-red-600">{show('expiry')}</Text>}
          </View>
          <View className="flex-1 gap-1.5">
            <View className="flex-row items-center gap-1.5">
              <Text className="text-sm font-semibold text-ink">CVV</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={translateUI('card.cvvHelp', undefined, 'What is CVV?')} hitSlop={10}
                onPress={() => setCvvHelp(open => !open)} className="h-5 w-5 items-center justify-center rounded-full bg-[#F2F2F7]">
                <Text className="text-xs font-bold text-ink">?</Text>
              </Pressable>
            </View>
            <TextInput value={card.cvv} onChangeText={v => update('cvv', v)} onBlur={() => setTouched(t => ({ ...t, cvv: true }))}
              keyboardType="number-pad" secureTextEntry autoComplete="cc-csc" textContentType="none" autoCorrect={false} editable={!busy}
              placeholder={'•'.repeat(cvvMax)} placeholderTextColor="#9CA3AF" maxLength={cvvMax} accessibilityLabel="CVV"
              className={`${input} ${border('cvv')}`} />
            {show('cvv') && <Text accessibilityLiveRegion="polite" className="text-xs text-red-600">{show('cvv')}</Text>}
          </View>
        </View>
        {cvvHelp && <Text className="text-xs text-ink/60">
          {network === 'amex'
            ? translateUI('card.cvvAmex', undefined, 'The 4-digit code printed on the front of your card.')
            : translateUI('card.cvvOther', undefined, 'The 3-digit code on the back of your card, next to the signature strip.')}
        </Text>}

        <View className="gap-1.5">
          <Text className="text-sm font-semibold text-ink">{translateUI('card.name', undefined, 'Name on card')}</Text>
          <TextInput value={card.name} onChangeText={v => update('name', v)} onBlur={() => setTouched(t => ({ ...t, name: true }))}
            autoCapitalize="characters" autoComplete="cc-name" textContentType="name" autoCorrect={false} editable={!busy}
            placeholder="NAME AS ON CARD" placeholderTextColor="#9CA3AF" maxLength={26} accessibilityLabel="Name on card"
            className={`${input} ${border('name')} uppercase`} />
          {show('name') && <Text accessibilityLiveRegion="polite" className="text-xs text-red-600">{show('name')}</Text>}
        </View>
      </View>

      {!!failure && <Text accessibilityRole="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{failure}</Text>}

      <Text className="px-1 text-xs leading-5 text-ink/60">
        {translateUI('card.note', undefined, 'Your card details go securely to our payment partner Razorpay. Gloceries never sees or stores your full card number or CVV. Your bank will ask for an OTP to confirm.')}
      </Text>

      <Pressable accessibilityRole="button" accessibilityState={{ disabled: !valid || busy, busy }} disabled={!valid || busy} onPress={() => void proceed()}
        style={{ backgroundColor: GREEN, opacity: !valid || busy ? 0.45 : 1 }} className="h-14 flex-row items-center justify-center gap-2 rounded-2xl">
        {busy && <ActivityIndicator color="#FFFFFF" />}
        <Text className="text-base font-bold text-white">
          {busy ? translateUI('card.waitingBank', undefined, 'Waiting for your bank…') : translateUI('card.pay', { value1: amount }, 'Pay ₹{value1}')}
        </Text>
      </Pressable>

      {!!failure && <Pressable accessibilityRole="button" onPress={leave} className="items-center py-3">
        <Text className="font-semibold text-ink/70">{translateUI('card.otherMethod', undefined, 'Choose another payment method')}</Text>
      </Pressable>}
    </KeyboardAwareScrollView>
  </View>;
}
