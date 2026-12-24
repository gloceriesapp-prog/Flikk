import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../features/language/translate';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { IconlyArrowLeft } from '../../components/icons/iconly';
import {
  cardErrors, cvvLength, detectNetwork, digitsOnly, formatCardNumber, formatExpiry, isCardValid, maxNumberLength,
  NETWORK_LABEL, normalizeName, type CardFields,
} from './cardValidation';
import { isCardRelatedFailure } from './cardPayment';
import { OutlinedField } from './OutlinedField';
import { protectCardScreen } from './screenProtection';

type Field = keyof CardFields;
export interface CardFailure { reason: string | null; cancelled: boolean; detail?: string | null }
const GREEN = '#1E5B33';
const EMPTY: CardFields = { number: '', expiry: '', cvv: '', name: '' };
const UNTOUCHED: Record<Field, boolean> = { number: false, expiry: false, cvv: false, name: false };

export function cardFailureMessage(failure: CardFailure): string {
  const base = failure.cancelled
    ? translateUI('card.cancelled', undefined, 'Payment cancelled. Try again or choose another method.')
    : translateUI('card.failed', undefined, 'Payment failed. Try again or choose another method.');
  return failure.detail && !failure.cancelled ? `${base}\n${failure.detail}` : base;
}

// "Add New Card": number, Valid Through (MM/YY) + CVV, name on card, then
// Proceed. Card values live only in this component's state: they go to the
// caller's onProceed (which hands them straight to the native Razorpay SDK),
// the CVV is wiped when the app leaves the foreground, and everything is
// wiped on close. Razorpay and the bank show the OTP page after Proceed.
export function AddCardForm({ subtitle, amount, onBack, onProceed, onOtherMethod, initialFailure }: {
  subtitle: string;
  amount: number;
  onBack: () => void;
  onProceed: (card: CardFields) => Promise<CardFailure | void>;
  onOtherMethod?: () => void;
  initialFailure?: CardFailure;
}) {
  useLanguageRender();
  const [card, setCard] = useState<CardFields>(EMPTY);
  const [touched, setTouched] = useState(UNTOUCHED);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(initialFailure ? cardFailureMessage(initialFailure) : '');
  const [cvvHelp, setCvvHelp] = useState(false);
  const paying = useRef(false);

  useEffect(() => protectCardScreen(), []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state !== 'active') setCard(c => ({ ...c, cvv: '' })); });
    return () => { sub.remove(); setCard(EMPTY); };
  }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (!paying.current) onBack(); return true; });
    return () => sub.remove();
  }, [onBack]);

  const network = detectNetwork(card.number);
  const errors = cardErrors(card);
  const valid = isCardValid(card);
  const cvvMax = cvvLength(network);
  const show = (field: Field) => (touched[field] ? errors[field] : null);
  const touch = (field: Field) => setTouched(t => ({ ...t, [field]: true }));

  function update(field: Field, value: string) {
    setFailure('');
    setCard(current => {
      if (field === 'number') {
        const next = formatCardNumber(value);
        if (digitsOnly(next).length >= maxNumberLength(next)) touch('number');
        return { ...current, number: next, cvv: current.cvv.slice(0, cvvLength(detectNetwork(next))) };
      }
      if (field === 'expiry') {
        const next = formatExpiry(value, current.expiry);
        if (next.length === 5) touch('expiry');
        return { ...current, expiry: next };
      }
      if (field === 'cvv') {
        const length = cvvLength(detectNetwork(current.number));
        const next = digitsOnly(value).slice(0, length);
        if (next.length === length) touch('cvv');
        return { ...current, cvv: next };
      }
      return { ...current, name: normalizeName(value) };
    });
  }

  async function proceed() {
    if (paying.current) return;
    setTouched({ number: true, expiry: true, cvv: true, name: true });
    if (!isCardValid(card)) return;
    paying.current = true;
    setBusy(true);
    setFailure('');
    try {
      const outcome = await onProceed(card);
      if (outcome) {
        setCard(current => (isCardRelatedFailure(outcome.reason) ? { ...EMPTY, name: current.name } : { ...current, cvv: '' }));
        setTouched(UNTOUCHED);
        setFailure(cardFailureMessage(outcome));
      }
    } finally {
      paying.current = false;
      setBusy(false);
    }
  }

  const total = amount.toLocaleString('en-IN', { maximumFractionDigits: 2 });

  return <View className="flex-1 bg-white">
    <View className="flex-row items-center gap-2 border-b border-black/5 px-3 pb-3 pt-safe-offset-2">
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI('card.back', undefined, 'Go back')} disabled={busy}
        onPress={onBack} className="h-11 w-11 items-center justify-center rounded-full">
        <IconlyArrowLeft size={22} color="#111111" />
      </Pressable>
      <View className="flex-1">
        <Text className="text-[18px] font-bold text-ink">{translateUI('card.title', undefined, 'Add New Card')}</Text>
        <Text className="text-[13px] text-ink/55">{subtitle}</Text>
      </View>
    </View>

    <KeyboardAwareScrollView className="flex-1" contentContainerClassName="gap-5 px-4 pb-6 pt-6" bottomOffset={120} keyboardShouldPersistTaps="handled">
      <View>
        <OutlinedField label={translateUI('card.number', undefined, 'Card Number')} value={card.number} error={show('number')}
          onChangeText={v => update('number', v)} onBlur={() => touch('number')} editable={!busy}
          keyboardType="number-pad" textContentType="creditCardNumber" autoComplete="cc-number" autoCorrect={false} maxLength={23} />
        {network && !show('number') && <Text accessibilityLabel={NETWORK_LABEL[network]}
          className="absolute right-3 top-[18px] rounded-md bg-[#F2F2F7] px-2 py-0.5 text-xs font-bold text-ink">{NETWORK_LABEL[network].toUpperCase()}</Text>}
      </View>

      <View className="flex-row gap-3">
        <View style={{ flex: 1.9 }}>
          <OutlinedField label={translateUI('card.validThrough', undefined, 'Valid Through (MM/YY)')} value={card.expiry} error={show('expiry')}
            onChangeText={v => update('expiry', v)} onBlur={() => touch('expiry')} editable={!busy}
            keyboardType="number-pad" autoComplete="cc-exp" textContentType="none" autoCorrect={false} maxLength={5} />
        </View>
        <View style={{ flex: 1 }}>
          <OutlinedField label="CVV" value={card.cvv} error={show('cvv')}
            onChangeText={v => update('cvv', v)} onBlur={() => touch('cvv')} editable={!busy}
            keyboardType="number-pad" secureTextEntry autoComplete="cc-csc" textContentType="none" autoCorrect={false} maxLength={cvvMax} />
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setCvvHelp(open => !open)} className="ml-1 mt-1">
            <Text className="text-xs font-semibold" style={{ color: GREEN }}>{translateUI('card.cvvWhat', undefined, 'What is CVV?')}</Text>
          </Pressable>
        </View>
      </View>
      {cvvHelp && <Text className="-mt-3 text-xs text-ink/60">
        {network === 'amex'
          ? translateUI('card.cvvAmex', undefined, 'The 4-digit code printed on the front of your card.')
          : translateUI('card.cvvOther', undefined, 'The 3-digit code on the back of your card.')}
      </Text>}

      <OutlinedField label={translateUI('card.name', undefined, 'Name on Card')} value={card.name} error={show('name')}
        onChangeText={v => update('name', v)} onBlur={() => touch('name')} editable={!busy}
        autoCapitalize="characters" autoComplete="cc-name" textContentType="name" autoCorrect={false} maxLength={26} />

      {!!failure && <View className="gap-2 rounded-xl bg-red-50 px-4 py-3">
        <Text accessibilityRole="alert" className="text-sm font-semibold text-red-700">{failure}</Text>
        {onOtherMethod && <Pressable accessibilityRole="button" onPress={onOtherMethod} disabled={busy}>
          <Text className="text-sm font-semibold text-ink underline">{translateUI('card.otherMethod', undefined, 'Choose another payment method')}</Text>
        </Pressable>}
      </View>}
    </KeyboardAwareScrollView>

    <View className="gap-3 border-t border-black/5 bg-white px-4 pb-safe-offset-3 pt-3">
      <Text className="text-center text-[12px] leading-[17px] text-ink/55">
        {translateUI('card.note', undefined, 'Your card details go securely to our payment partner Razorpay. Gloceries never sees or stores your full card number or CVV. Your bank will ask for an OTP to confirm.')}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI('card.proceedLabel', { value1: total }, 'Proceed to pay ₹{value1}')}
        accessibilityState={{ disabled: !valid || busy, busy }} disabled={!valid || busy} onPress={() => void proceed()}
        style={{ backgroundColor: GREEN, opacity: !valid || busy ? 0.45 : 1 }} className="h-[54px] flex-row items-center justify-center gap-2 rounded-xl">
        {busy && <ActivityIndicator color="#FFFFFF" />}
        <Text className="text-[16px] font-bold text-white">
          {busy ? translateUI('card.waitingBank', undefined, 'Waiting for your bank…') : translateUI('card.proceed', undefined, 'Proceed')}
        </Text>
      </Pressable>
    </View>
  </View>;
}
