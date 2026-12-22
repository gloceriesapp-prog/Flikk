import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { ActivityIndicator, Platform, Pressable, View } from 'react-native';
import { Call02Icon } from '@hugeicons/core-free-icons';
import type { ApiAddress } from '../../../api/addresses';
import type { DeliveryLocation } from '../../../store/useLocationStore';
import { mapAddressLabel } from '../../../features/delivery-address/mapAddress';
import { AppIcon } from '../../../components/AppIcon';
import { IconlyHome } from '../../../components/icons/iconly';

interface Props {
  loading: boolean;
  address: ApiAddress | null;
  location?: DeliveryLocation | null;
  onChange: () => void;
  onAdd: () => void;
  // The matched address lacks house details or a name: ask for them.
  incomplete?: boolean;
  onComplete?: () => void;
}

// Keep the recipient details, but display the address resolved for this
// delivery pin rather than the separately typed rider directions.
export function CartDeliveryAddressCard({ loading, address, location, onChange, onAdd, incomplete = false, onComplete }: Props) {
  useLanguageRender();
  const name = address?.recipient_name.trim() || address?.label || 'Delivery address';
  const addressText = address ? mapAddressLabel(address, location) : '';
  const phone = address?.recipient_phone?.trim();

  return <View className="gap-2 rounded-3xl bg-white p-3.5">
    <Text accessibilityRole="header" className="font-bold tracking-tight text-ink/90" style={{ fontSize: Platform.OS === 'ios' ? 18 : 17 }}>{translateUI("ui.e2afb17ad51543da", undefined, "Delivering to")}</Text>
    {loading ? <View className="flex-row items-center gap-2 rounded-2xl bg-[#F5F5F5] px-3 py-2.5">
      <ActivityIndicator size="small" color="#737579" />
      <Text className="text-[14px] text-ink/60">{translateUI("ui.73c65d85832ff3ba", undefined, "Loading delivery address…")}</Text>
    </View> : address ? <View className="gap-1.5 rounded-2xl bg-[#F5F5F5] px-3 py-2.5">
      <View className="flex-row items-center gap-2">
        <IconlyHome size={20} color="#333333" active />
        <Text className="min-w-0 flex-1 text-[16px] font-bold text-ink" numberOfLines={2}>{name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.4114b2349cd46dd7", undefined, "Change delivery address")} onPress={onChange} hitSlop={8} className="min-h-8 items-center justify-center pl-2">
          <Text className="text-[14px] font-semibold text-[#155DFC]">{translateUI("ui.c0bf75bd78bf9572", undefined, "Change")}</Text>
        </Pressable>
      </View>
      <Text className="text-[13px] font-medium leading-[19px] text-[#333333]">{addressText}</Text>
      {incomplete && <Pressable accessibilityRole="button" onPress={onComplete} testID="cart-address-incomplete"
        className="mt-0.5 rounded-xl px-3 py-2" style={{ backgroundColor: '#FCEEF0' }}>
        <Text className="text-[13px] font-semibold" style={{ color: '#8E1B2E' }}>
          {translateUI('ui.cart_address_incomplete', undefined, 'Add your house details and name so the rider can find you. Tap to complete.')}
        </Text>
      </Pressable>}
      {phone ? <View className="flex-row items-center gap-2">
        <AppIcon icon={Call02Icon} size={17} color="#505257" />
        <Text className="text-[13px] font-medium text-[#505257]">{phone}</Text>
      </View> : null}
    </View> : <Pressable accessibilityRole="button" onPress={onAdd} className="min-h-12 items-center justify-center rounded-2xl bg-[#F5F5F5] px-4 py-3">
      <Text className="text-[14px] font-semibold text-[#155DFC]">{translateUI("ui.f677eccdc84ac1bd", undefined, "Add delivery address")}</Text>
    </Pressable>}
  </View>;
}
