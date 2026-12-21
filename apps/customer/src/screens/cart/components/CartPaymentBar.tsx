import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { BankIcon, CreditCardIcon } from '@hugeicons/core-free-icons';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI, useLanguageRender } from '../../../features/language/translate';
import { actionColors } from '../../../theme/tokens';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage } from '../../../components/AppImage';
import { IconlyChevronDown } from '../../../components/icons/IconlyChevronDown';
import { UpiAppLogo } from '../../../components/payments/UpiAppLogo';
import { paymentMethodLabel, type PaymentMethod } from '../../../payments/paymentMethod';
import type { UpiApp } from '../../../payments/upiApps';
import { useCopy } from '../../../api/appConfig';

interface Props {
  total: number | null; busy: boolean; loading?: boolean; disabled: boolean; storeClosed?: boolean;
  addressPrompt?: string; onProceed: () => void;
  paymentMethod?: PaymentMethod | null; upiApps?: UpiApp[]; bankName?: string; onChangeMethod?: () => void;
}

// Selecting a method never places an order. Cart owns the explicit final confirmation.
export function CartPaymentBar({total,busy,loading=false,disabled,storeClosed=false,addressPrompt,onProceed,paymentMethod=null,upiApps=[],bankName,onChangeMethod}: Props) {
  useLanguageRender();
  // Admin App content: checkout.placeOrder.cta (default "Select payment method").
  const chooseLabel=useCopy('checkout.placeOrder.cta');
  const amount=total==null?null:`₹${total.toLocaleString('en-IN',{maximumFractionDigits:2})}`;
  const selected=!!paymentMethod && !addressPrompt;
  const blocked=busy || (!addressPrompt && (disabled || storeClosed || (selected && total==null)));
  const label=addressPrompt ?? (storeClosed ? translateCopy('Store closed') : !selected ? chooseLabel
    : amount ? translateUI('cart.placeOrderTotal',{value1:amount},'Place order | {value1}') : translateCopy(loading?'Checking total…':'Place order'));
  const app=upiApps.find(app=>`upi_app:${app.id}`===paymentMethod);
  const methodLabel=paymentMethod==='cod'?translateCopy('Cash'):paymentMethod?translateCopy(bankName && paymentMethod==='netbanking'?bankName:paymentMethodLabel(paymentMethod,upiApps)):'';
  return <View className="border-t border-[#E6E6EB] bg-white px-4 pb-safe-offset-3 pt-3" style={styles.row}>
    {selected && <Pressable onPress={onChangeMethod} disabled={busy || !onChangeMethod} accessibilityRole="button"
      accessibilityLabel={translateUI('cart.changePayment',{value1:methodLabel},'Change payment method, currently {value1}')} accessibilityState={{disabled:busy || !onChangeMethod}}
      className="flex-row items-center gap-2" style={styles.method}>
      <View className="h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-[#E5E6EA] bg-white">
        {paymentMethod==='cod'?<AppImage source={require('../../../../assets/payment/cash-stack.png')} contentFit="contain" style={{width:38,height:38}} accessible={false}/>
          :app?<UpiAppLogo app={app} size={32}/>:<AppIcon icon={paymentMethod==='netbanking'?BankIcon:CreditCardIcon} size={25} color="#333945"/>}
      </View>
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-1"><Text className="text-[12px] text-[#74777D]">{translateCopy('Pay with')}</Text><IconlyChevronDown size={13} color="#74777D"/></View>
        <Text numberOfLines={1} className="mt-0.5 text-[15px] font-bold text-[#1B2027]">{methodLabel}</Text>
      </View>
    </Pressable>}
    <Pressable onPress={onProceed} disabled={blocked} accessibilityRole="button" accessibilityState={{disabled:blocked,busy}}
      accessibilityLabel={label} className="active:opacity-85"
      style={[styles.button, {
        backgroundColor: storeClosed && !addressPrompt ? '#E7E7EA' : actionColors.fill,
        opacity: blocked && !storeClosed ? 0.5 : 1,
      }]}>
      {busy?<ActivityIndicator color="#FFFFFF"/>:<Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}
        className={`text-[16px] font-semibold ${storeClosed&&!addressPrompt?'text-[#737373]':'text-white'}`}>{label}</Text>}
    </Pressable>
  </View>;
}

// Native layout values keep both controls measurable on iOS and Android. A static
// style also lets NativeWind merge the button colour without a Pressable callback.
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, width: '100%' },
  method: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 54 },
  button: {
    flexGrow: 2, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 52,
    alignItems: 'center', justifyContent: 'center', borderRadius: 16, paddingHorizontal: 12,
  },
});
