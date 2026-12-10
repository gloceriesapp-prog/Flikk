// One order line within a settlement's full history — Order ID, date/time,
// and what the store gets for it (no commission or fee shown).

import { Text, View } from 'react-native';
import { type ApiPayoutOrder } from '../../../api/payouts';

interface Props {
  order: ApiPayoutOrder;
  isLast: boolean;
}

function formatOrderDateTime(deliveredAt: string): string {
  const date = new Date(deliveredAt);

  // Format: "Sun, 18 Sep"
  const formattedDate = date.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  // Format: "2:30 PM"
  const formattedTime = date.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

  return `${formattedDate} • ${formattedTime}`;
}

export function PayoutOrderHistoryRow({ order, isLast }: Props) {
  return (
    <View className={`py-3.5 ${isLast ? '' : 'border-b border-black/5'}`}>
      {/* Top Row: Order ID (Left), Formatted Date & Time (Right) */}
      <View className="flex-row items-center justify-between">
        <Text className="text-[14.5px] font-semibold text-ink">
          Order ID: <Text className="font-bold">{order.orderNumber}</Text>
        </Text>

        <Text className="text-[12.5px] font-medium text-ink/50">
          {formatOrderDateTime(order.deliveredAt)}
        </Text>
      </View>

      {/* What the store gets for this order. No commission or fee shown. */}
      <View className="mt-1.5 flex-row items-center gap-1.5">
        <View className="ml-auto flex-row items-center gap-1">
          <Text className="text-[13.5px] font-semibold text-emerald-700/70">You get</Text>
          <Text className="text-[13.5px] font-semibold text-emerald-600" style={{ fontVariant: ['tabular-nums'] }}>
            ₹{order.netAmount.toLocaleString('en-IN')}
          </Text>
        </View>
      </View>
      {taxLine(order) && <Text className="mt-1 text-[12px] font-medium text-ink/40">{taxLine(order)}</Text>}
    </View>
  );
}

// "TCS ₹1.50 · TDS ₹0.30", only the tax deductions that apply (the fee's GST
// is part of the commission, which partners are not shown).
function taxLine(order: ApiPayoutOrder): string | null {
  const parts = ([['TCS', order.tcsPaise], ['TDS', order.tdsPaise]] as const)
    .filter(([, paise]) => (paise ?? 0) > 0)
    .map(([label, paise]) => `${label} ₹${((paise ?? 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`);
  return parts.length ? parts.join(' · ') : null;
}