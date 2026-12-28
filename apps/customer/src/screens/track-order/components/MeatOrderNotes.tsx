// Two short notices for meat and fish orders: a shop whose items were removed
// (the rest still comes), and meat past the ready time the shop gave. Amounts
// are the server's (trips.total and trips.removed_amount).
import { Text, View } from 'react-native';
import type { ApiOrder } from '../../../api/orders';
import { translateUI } from '../../../features/language/translate';

type Leg = Pick<ApiOrder, 'status' | 'leg_declined_at' | 'has_meat' | 'preparation_deadline_at' | 'stores' | 'payment_method'>;

export function removedLegs<T extends Pick<ApiOrder, 'leg_declined_at'>>(legs: T[]): T[] {
  return legs.filter((leg) => !!leg.leg_declined_at);
}

export function meatIsLate(legs: Leg[], now = Date.now()): boolean {
  return legs.some((leg) => leg.has_meat && leg.status === 'placed' && !!leg.preparation_deadline_at && Date.parse(leg.preparation_deadline_at) < now);
}

const rupees = (amount: number) => `₹${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

export function MeatOrderNotes({ legs, total, removedAmount }: { legs: Leg[]; total?: number; removedAmount?: number | string }) {
  const removed = removedLegs(legs);
  // Nothing left of the order: the cancellation card explains it instead.
  const showRemoved = removed.length > 0 && legs.some((leg) => leg.status !== 'cancelled');
  const late = meatIsLate(legs);
  if (!showRemoved && !late) return null;
  const off = Number(removedAmount ?? 0);
  const cash = removed[0]?.payment_method === 'cod';
  return (
    <View className="w-full gap-2 rounded-2xl bg-white p-4" testID="meat-order-notes">
      {showRemoved ? <>
        <Text className="text-[15px] font-semibold text-ink">{translateUI('track.meat.removedTitle', { value1: removed.map((leg) => leg.stores?.name ?? 'Shop').join(', ') }, '{value1} could not take your meat or fish')}</Text>
        <Text className="text-[13.5px] text-gray-500">
          {cash
            ? translateUI('track.meat.removedCash', { value1: rupees(Math.max(0, Number(total ?? 0) - off)) }, 'Those items were removed. The rest is still coming. You now pay {value1} in cash.')
            : translateUI('track.meat.removedOnline', { value1: rupees(off) }, 'Those items were removed. The rest is still coming. {value1} is being refunded.')}
        </Text>
      </> : null}
      {late ? <Text className="text-[13.5px] font-semibold text-[#B45309]">{translateUI('track.meat.late', undefined, 'Your meat or fish is taking longer than expected.')}</Text> : null}
    </View>
  );
}
