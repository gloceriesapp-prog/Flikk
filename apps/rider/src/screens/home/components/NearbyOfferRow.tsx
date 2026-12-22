// One open dispatch offer in Home's "Pickups near you" list. Tapping opens the
// order alert sheet (features/order-alert), where the rider accepts or skips —
// the list itself never accepts.

import { Pressable, Text, View } from 'react-native';
import { ChevronRight, Store } from 'lucide-react-native';
import type { DispatchOffer } from '../../../api/dispatch';
import { colors } from '../../../theme/tokens';
import { useRiderOrdersStore } from '../../../store/useRiderOrdersStore';

export function NearbyOfferRow({ offer }: { offer: DispatchOffer }) {
  const open = useRiderOrdersStore((s) => s.openOfferPopup);
  return (
    <Pressable
      onPress={() => open(offer.orderId)}
      accessibilityRole="button"
      accessibilityLabel={`Pickup at ${offer.storeName}, earn ₹${offer.payout}`}
      className="flex-row items-center gap-3 rounded-2xl border border-[#EAECEE] bg-white px-4 py-3.5"
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: '#E8EFFF' }}>
        <Store size={20} color={colors.primary} strokeWidth={2} />
      </View>
      <View className="flex-1">
        <Text className="text-[15px] font-bold text-ink" numberOfLines={1}>{offer.storeName}</Text>
        <Text className="mt-0.5 text-[13px] font-medium text-ink/55" numberOfLines={1}>
          {offer.totalKm.toFixed(1)} km · to {offer.dropLabel}
        </Text>
      </View>
      <Text className="text-[16px] font-bold text-ink" style={{ fontVariant: ['tabular-nums'] }}>₹{offer.payout}</Text>
      <ChevronRight size={18} color={`${colors.ink}66`} strokeWidth={2} />
    </Pressable>
  );
}
