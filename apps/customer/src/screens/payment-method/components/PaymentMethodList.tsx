import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { Pressable, View } from 'react-native';
import { InlinePayButton, SelectedTick, usePaymentConfirm } from './paymentChoice';
import { BankIcon, CreditCardIcon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { popularUpiApps } from '../../../payments/popularUpiApps';
import { WalletOptions } from './WalletOptions';
import { UpiAppLogo } from '../../../components/payments/UpiAppLogo';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage } from '../../../components/AppImage';
import { colors, minTouchTarget } from '../../../theme/tokens';
import type { UpiApp } from '../../../payments/upiApps';

import type { AllowedPaymentMethods, PaymentMethod } from '../../../payments/paymentMethod';



const BRAND_ACCENT = colors.limeDeep;

// Checkout: tick circle; profile preference: the original arrow.
function SelectionArrow({ selected }: { selected: boolean }) {
  useLanguageRender();
  if (usePaymentConfirm()) return <SelectedTick selected={selected} />;
  return <AppIcon icon={ArrowRight01Icon} size={20} color={selected ? BRAND_ACCENT : colors.ink} />;
}

function AppBadge({ icon }: { icon: typeof CreditCardIcon }) {
  useLanguageRender();
  return (
    <View className="h-12 w-12 items-center justify-center border border-gray-100">
      <AppIcon icon={icon} size={26} color={colors.ink} />
    </View>
  );
}

function MethodRow({ icon, title, subtitle, selected, onPress, label }: {
  icon: typeof CreditCardIcon; title: string; subtitle: string; selected: boolean; onPress: () => void; label: string;
}) {
  useLanguageRender();
  return (
    <View>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
        accessibilityState={{ selected }} className="flex-row items-center gap-3" style={{ minHeight: minTouchTarget }}>
        <AppBadge icon={icon} />
        <View className="flex-1">
          <Text className="text-[15px] font-medium text-ink">{title}</Text>
          <Text className="mt-0.5 text-[12.5px] font-medium text-ink/50">{subtitle}</Text>
        </View>
        <SelectionArrow selected={selected} />
      </Pressable>
      <InlinePayButton selected={selected} />
    </View>
  );
}

interface Props {
  method: PaymentMethod | null;
  onSelect: (method: PaymentMethod) => void;
  onWalletSelect?: (method: PaymentMethod, contact: string) => void;
  upiApps: UpiApp[];
  // Methods switched off by admin are not offered (GET /payments/availability).
  allowed?: AllowedPaymentMethods;
  // Resume an existing S2S intent without offering a different payment flow.
  upiOnly?: boolean;
}

// Put the saved or currently selected preference first.
export function orderUpiApps(apps: UpiApp[], method: PaymentMethod | null): UpiApp[] {
  const lastId = method?.startsWith('upi_app:') ? method.slice('upi_app:'.length) : null;
  return [...apps].sort((a, b) => Number(b.id === lastId) - Number(a.id === lastId));
}

export function PaymentMethodList({ method, onSelect, onWalletSelect, upiApps: detectedApps, allowed = { cod: true, online: true }, upiOnly = false }: Props) {
  useLanguageRender();
  const confirm = usePaymentConfirm();
  const selectedUpiAppId = method?.startsWith('upi_app:') ? method.slice('upi_app:'.length) : null;
  const upiApps = allowed.online ? orderUpiApps(popularUpiApps(detectedApps), method) : [];

  return (
    <View className="mt-6 gap-6">
      {!allowed.online && (
        <Text className="px-1 text-[13px] font-medium text-ink/60">
          {allowed.cod ? translateUI("ui.f51a3e8dc6a1c781", undefined, "Online payment is not available right now. You can pay cash on delivery.") : translateUI("ui.4e41cfde423f6718", undefined, "Payments are not available right now. Please try again later.")}
        </Text>
      )}
      {upiApps.length > 0 ? (
        <View>
          <Text className="mb-2 px-1 text-[17px] font-semibold text-ink/90">{translateUI("ui.8238ce1dbe812397", undefined, "Pay with UPI app")}</Text>
          <View className="bg-white p-4" style={{ borderRadius: 12 }}>
            {upiApps.map((app, index) => {
              const isSelected = selectedUpiAppId === app.id;
              const isLast = index === upiApps.length - 1;
              return (
                <View key={app.id} className={isLast ? '' : 'mb-3 border-b border-dashed border-gray-100 pb-3'}>
                  <Pressable onPress={() => onSelect(`upi_app:${app.id}`)} accessibilityRole="button"
                    accessibilityLabel={translateUI("ui.82e5ef88112a9b0f", {value1: app.name}, "Pay with {value1}")} accessibilityState={{ selected: isSelected }}
                    className="flex-row items-center gap-3" style={{ minHeight: minTouchTarget }}>
                    <UpiAppLogo app={app} />
                    <View className="flex-1 flex-row items-center gap-2">
                      <Text className="text-[15px] font-medium text-ink">{app.name}</Text>
                      
                      {index === 0 && app.id === selectedUpiAppId && !confirm ? (
                        <View className="rounded-full bg-lime-soft px-2 py-0.5">
                          <Text className="text-[10.5px] font-semibold uppercase tracking-wide text-ink">{translateUI("ui.57fd7a0cf33f2666", undefined, "Selected")}</Text>
                        </View>
                      ) : null}
                    </View>
                    <SelectionArrow selected={isSelected} />
                  </Pressable>
                  <InlinePayButton selected={isSelected} />
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* UPI first, then pay at the door: the two ways most customers here pay. */}
      {allowed.cod && !upiOnly && <View>
        <Text className="mb-2 px-1 text-[17px] font-semibold text-ink/90">{translateUI("ui.87e55508402b8f15", undefined, "Pay on Delivery")}</Text>
        <View className="bg-white p-4 mt-1" style={{ borderRadius: 12 }}>
          <Pressable onPress={() => onSelect('cod')} accessibilityRole="button" accessibilityLabel={translateUI("ui.322a6fb9ee2165df", undefined, "Cash on delivery")}
            accessibilityState={{ selected: method === 'cod' }} className="flex-row items-center gap-3" style={{ minHeight: minTouchTarget }}>
            <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-white">
              <AppImage source={require('../../../../assets/payment/cash-stack.png')} contentFit="contain" style={{ width: 64, height: 64 }} accessible={false} />
            </View>
            <View className="flex-1">
              <Text className="text-[15px] font-medium text-ink">{translateUI("ui.f68cae27c6afa352", undefined, "Cash on Delivery")}</Text>
              <Text className="mt-0.5 text-[12.5px] text-ink/50 font-medium">{translateUI("ui.11a2a194e39034e5", undefined, "Pay the rider in cash at your door.")}</Text>
            </View>
            <SelectionArrow selected={method === 'cod'} />
          </Pressable>
          <InlinePayButton selected={method === 'cod'} />
        </View>
      </View>}
      {allowed.online && !upiOnly && <View>
        <Text className="mb-2 px-1 text-[17px] font-semibold text-ink/90">{translateUI("ui.b29b9b47eb254eff", undefined, "Cards & netbanking")}</Text>
        <View className="bg-white p-4" style={{ borderRadius: 12 }}>
          <View className="mb-3 border-b border-dashed border-gray-100 pb-3">
            <MethodRow icon={CreditCardIcon} title={translateUI("ui.9868fd60dd4bce93", undefined, "Credit / Debit Card")} subtitle={translateUI("ui.aa26310bd9df797c", undefined, "Secure card payment")}
              selected={method === 'card'} onPress={() => onSelect('card')} label={translateUI("ui.d908a8dd5b0c8e75", undefined, "Pay with credit or debit card")} />
          </View>
          <MethodRow icon={BankIcon} title={translateUI("ui.3e4515c11f958ba1", undefined, "Netbanking")} subtitle={translateUI("ui.4d3b598bbeda310c", undefined, "Choose from available banks")}
            selected={method === 'netbanking'} onPress={() => onSelect('netbanking')} label={translateUI("ui.1d35b18843faeea9", undefined, "Pay with netbanking")} />
        </View>
      </View>}

      {allowed.online && !upiOnly && <WalletOptions method={method} onSelect={onWalletSelect ?? onSelect} />}

    </View>
  );
}
