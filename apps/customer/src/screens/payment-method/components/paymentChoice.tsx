import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { createContext, useContext, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Tick01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { brandColors } from '../../../theme/tokens';

// Checkout mode for the payment list: tapping a row only selects it, the
// selected row shows a maroon tick and a "Pay via …" button right under it.
// null (profile preference) keeps the original tap-to-act arrow rows.
export interface PaymentConfirm { label: string; onConfirm: () => void }
export const PaymentConfirmContext = createContext<PaymentConfirm | null>(null);
export const usePaymentConfirm = () => useContext(PaymentConfirmContext);

// Brand maroon, same as the cart's pay button.
const BRAND = brandColors.fill;

export function SelectedTick({ selected }: { selected: boolean }) {
  return selected ? (
    <View className="h-[26px] w-[26px] items-center justify-center rounded-full" style={{ backgroundColor: BRAND }}>
      <AppIcon icon={Tick01Icon} size={16} color="#FFFFFF" strokeWidth={2.6} />
    </View>
  ) : (
    <View className="h-[26px] w-[26px] rounded-full border-2 border-[#D5D9E0]" />
  );
}

// Lines up under the option name (54px logo tile + 14px gap).
export function InlinePayButton({ selected }: { selected: boolean }) {
  const confirm = usePaymentConfirm();
  if (!selected || !confirm) return null;
  return (
    <Pressable onPress={confirm.onConfirm} accessibilityRole="button" accessibilityLabel={confirm.label}
      className="mb-4 ml-[68px] min-h-[52px] items-center justify-center rounded-2xl px-4 active:opacity-85" style={{ backgroundColor: BRAND }}>
      <Text numberOfLines={1} className="text-[16px] font-semibold text-white">{confirm.label}</Text>
    </Pressable>
  );
}

// Grouped payment card: bold title inside a white rounded card, rows split by
// hairlines, each method's logo in a small bordered tile.
export function PaymentGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="rounded-[20px] bg-white px-4 pt-5 pb-1">
      <Text accessibilityRole="header" className="mb-1 text-[17px] font-bold text-ink">{title}</Text>
      {children}
    </View>
  );
}
export function PaymentDivider() {
  return <View className="h-px bg-[#ECEEF1]" />;
}
export const LOGO_TILE_WIDTH = 54;
export function LogoTile({ children }: { children: ReactNode }) {
  return (
    <View className="items-center justify-center overflow-hidden rounded-md border border-[#E3E5E8] bg-white" style={{ width: LOGO_TILE_WIDTH, height: 38 }}>
      {children}
    </View>
  );
}
