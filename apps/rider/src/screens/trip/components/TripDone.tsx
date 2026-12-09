// End of a trip: a big tick and what this trip earned — delivery pay (by
// distance, capped — the admin pay rule, rider_delivery_pay), any extra-store
// pay and surge, the customer's tip, and the total — then back to Home on its
// own after a moment. On a multi-store trip every leg carries the whole
// trip's pay, so one leg is the receipt.

import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import type { RiderOrder } from '../../../data/mockOrders';
import { colors } from '../../../theme/tokens';

// Long enough to read the breakdown, short enough not to hold up the next order.
const AUTO_CLOSE_MS = 6000;

interface Props {
  receipt: RiderOrder;
  onClose: () => void;
}

const rupees = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View className="flex-row items-center justify-between py-1.5">
      <Text className={strong ? 'text-[16px] font-bold text-ink' : 'text-[15px] font-medium text-ink/60'}>{label}</Text>
      <Text className={strong ? 'text-[18px] font-extrabold text-ink' : 'text-[15px] font-semibold text-ink'} style={{ fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}

export function TripDone({ receipt, onClose }: Props) {
  useEffect(() => {
    const timer = setTimeout(onClose, AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [onClose]);

  const tip = receipt.tip ?? 0;
  const total = receipt.payout + tip;
  const km = receipt.distanceKm;

  return (
    <View className="flex-1 items-center justify-center bg-white px-6">
      <View className="h-24 w-24 items-center justify-center rounded-full" style={{ backgroundColor: colors.success }}>
        <Check size={52} color="#FFFFFF" strokeWidth={3} />
      </View>
      <Text className="mt-5 text-[24px] font-bold text-ink">Order delivered</Text>
      <Text className="mt-1 text-[15px] font-medium text-ink/55">You earned</Text>
      <Text className="mt-1 text-[44px] font-extrabold text-ink" style={{ fontVariant: ['tabular-nums'] }}>{rupees(total)}</Text>

      <View className="mt-6 w-full rounded-2xl border border-[#E6E8EC] px-4 py-3">
        <Line label={km > 0 ? `Delivery pay · ${km.toFixed(1)} km` : 'Delivery pay'} value={rupees(receipt.baseFare)} />
        {receipt.extraStopFare > 0 ? <Line label="Extra store pay" value={rupees(receipt.extraStopFare)} /> : null}
        {receipt.surge > 0 ? <Line label="Surge" value={rupees(receipt.surge)} /> : null}
        {tip > 0 ? <Line label="Customer tip" value={rupees(tip)} /> : null}
        <View className="my-1.5 h-px bg-[#E6E8EC]" />
        <Line label="Total" value={rupees(total)} strong />
      </View>

      <Pressable onPress={onClose} className="mt-8 h-12 items-center justify-center rounded-full px-8" style={{ backgroundColor: colors.primary }}>
        <Text className="text-[16px] font-semibold text-white">Back to home</Text>
      </Pressable>
    </View>
  );
}
