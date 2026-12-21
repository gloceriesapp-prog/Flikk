import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { Pressable, View } from 'react-native';
import { InlinePayButton, LogoTile, PaymentDivider, PaymentGroup, SelectedTick, usePaymentConfirm } from './paymentChoice';
import { BankIcon, CreditCardIcon, ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { popularUpiApps } from '../../../payments/popularUpiApps';
import { WalletOptions } from './WalletOptions';
import { UpiAppLogo } from '../../../components/payments/UpiAppLogo';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage } from '../../../components/AppImage';
import { actionColors, colors, minTouchTarget } from '../../../theme/tokens';
import type { UpiApp } from '../../../payments/upiApps';

import type { AllowedPaymentMethods, PaymentMethod } from '../../../payments/paymentMethod';



const BRAND_ACCENT = actionColors.fill;

// Checkout: tick circle; profile preference: the original arrow.
function SelectionArrow({ selected }: { selected: boolean }) {
  useLanguageRender();
  if (usePaymentConfirm()) return <SelectedTick selected={selected} />;
  return <AppIcon icon={ArrowRight01Icon} size={20} color={selected ? BRAND_ACCENT : colors.ink} />;
}

function AppBadge({ icon }: { icon: typeof CreditCardIcon }) {
  useLanguageRender();
  return (
    <LogoTile><AppIcon icon={icon} size={22} color={colors.ink} /></LogoTile>
  );
}

function MethodRow({ icon, title, subtitle, selected, onPress, label }: {
  icon: typeof CreditCardIcon; title: string; subtitle: string; selected: boolean; onPress: () => void; label: string;
}) {
  useLanguageRender();
  return (
    <View>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
        accessibilityState={{ selected }} className="flex-row items-center gap-3.5 py-4" style={{ minHeight: minTouchTarget }}>
        <AppBadge icon={icon} />
        <View className="flex-1">
          <Text className="text-[16px] font-semibold text-ink">{title}</Text>
          <Text className="mt-0.5 text-[13px] text-ink/50">{subtitle}</Text>
        </View>
        <SelectionArrow selected={selected} />
      </Pressable>
      <InlinePayButton selected={selected} />
    </View>
  );
}

// "+ Add New Card": opens our card form (Add New Card) for this checkout.
function AddNewCardRow({ selected, onPress }: { selected: boolean; onPress: () => void }) {
  useLanguageRender();
  return (
    <View>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected }}
        accessibilityLabel={translateUI("payments.addNewCardLabel", undefined, "Add a new credit or debit card")}
        className="flex-row items-center gap-3.5 py-4" style={{ minHeight: minTouchTarget }}>
        <View className="h-[42px] w-[54px] items-center justify-center rounded-lg border" style={{ borderColor: '#B9D3C2', backgroundColor: '#EEF5F0' }}>
          <Text className="text-[22px] font-semibold" style={{ color: '#1E5B33' }}>+</Text>
        </View>
        <View className="flex-1">
          <Text className="text-[16px] font-semibold" style={{ color: '#1E5B33' }}>{translateUI("payments.addNewCard", undefined, "Add New Card")}</Text>
          <Text className="mt-0.5 text-[13px] text-ink/50">{translateUI("payments.addNewCardSub", undefined, "Pay securely with your credit or debit card")}</Text>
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

// "Google Pay UPI", "Amazon Pay UPI": the row says it pays by UPI, not wallet/card.
export const upiAppLabel = (app: UpiApp) => `${app.name} UPI`;

export function PaymentMethodList({ method, onSelect, onWalletSelect, upiApps: detectedApps, allowed = { cod: true, online: true }, upiOnly = false }: Props) {
  useLanguageRender();
  const confirm = usePaymentConfirm();
  const selectedUpiAppId = method?.startsWith('upi_app:') ? method.slice('upi_app:'.length) : null;
  const upiApps = allowed.online ? popularUpiApps(detectedApps) : [];

  return (
    <View className="gap-3">
      {!allowed.online && (
        <Text className="px-1 text-[13px] font-medium text-ink/60">
          {allowed.cod ? translateUI("ui.f51a3e8dc6a1c781", undefined, "Online payment is not available right now. You can pay cash on delivery.") : translateUI("ui.4e41cfde423f6718", undefined, "Payments are not available right now. Please try again later.")}
        </Text>
      )}
      {upiApps.length > 0 ? (
        <PaymentGroup title={translateUI("ui.8238ce1dbe812397", undefined, "Pay with UPI app")}>
            {upiApps.map((app, index) => {
              const isSelected = selectedUpiAppId === app.id;
              return (
                <View key={app.id}>
                  {index > 0 && <PaymentDivider />}
                  <Pressable onPress={() => onSelect(`upi_app:${app.id}`)} accessibilityRole="button"
                    accessibilityLabel={translateUI("ui.82e5ef88112a9b0f", {value1: upiAppLabel(app)}, "Pay with {value1}")} accessibilityState={{ selected: isSelected }}
                    className="flex-row items-center gap-3.5 py-4" style={{ minHeight: minTouchTarget }}>
                    <LogoTile><UpiAppLogo app={app} size={28} /></LogoTile>
                    <View className="flex-1 flex-row items-center gap-2">
                      <Text className="text-[16px] font-semibold text-ink">{upiAppLabel(app)}</Text>
                      
                      {isSelected && !confirm ? (
                        <View className="rounded-full bg-[#FFF0F3] px-2 py-0.5">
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
        </PaymentGroup>
      ) : null}

      {/* UPI first, then pay at the door: the two ways most customers here pay. */}
      {allowed.cod && !upiOnly && <PaymentGroup title={translateUI("ui.87e55508402b8f15", undefined, "Pay on Delivery")}>
          <Pressable onPress={() => onSelect('cod')} accessibilityRole="button" accessibilityLabel={translateUI("ui.322a6fb9ee2165df", undefined, "Cash on delivery")}
            accessibilityState={{ selected: method === 'cod' }} className="flex-row items-center gap-3.5 py-4" style={{ minHeight: minTouchTarget }}>
            <LogoTile>
              <AppImage source={require('../../../../assets/payment/cash-stack.png')} contentFit="contain" style={{ width: 46, height: 46 }} accessible={false} />
            </LogoTile>
            <View className="flex-1">
              <Text className="text-[16px] font-semibold text-ink">{translateUI("ui.f68cae27c6afa352", undefined, "Cash on Delivery")}</Text>
              <Text className="mt-0.5 text-[13px] text-ink/50">{translateUI("ui.11a2a194e39034e5", undefined, "Pay the rider in cash at your door.")}</Text>
            </View>
            <SelectionArrow selected={method === 'cod'} />
          </Pressable>
          <InlinePayButton selected={method === 'cod'} />
      </PaymentGroup>}
      {allowed.online && !upiOnly && <PaymentGroup title={translateUI("payments.cardsTitle", undefined, "Credit & Debit Cards")}>
          <AddNewCardRow selected={method === 'card'} onPress={() => onSelect('card')} />
      </PaymentGroup>}
      {allowed.online && !upiOnly && <PaymentGroup title={translateUI("payments.moreOptions", undefined, "More Payment Options")}>
          <MethodRow icon={BankIcon} title={translateUI("ui.3e4515c11f958ba1", undefined, "Netbanking")} subtitle={translateUI("ui.4d3b598bbeda310c", undefined, "Choose from available banks")}
            selected={method === 'netbanking'} onPress={() => onSelect('netbanking')} label={translateUI("ui.1d35b18843faeea9", undefined, "Pay with netbanking")} />
      </PaymentGroup>}

      {allowed.online && !upiOnly && <WalletOptions method={method} onSelect={onWalletSelect ?? onSelect} />}

    </View>
  );
}
