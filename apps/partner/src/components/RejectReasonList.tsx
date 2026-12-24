// "Why are you rejecting this order?" — shared by the new-order alert and
// Order detail. The picked STORE_REJECT_REASONS code is stored as the order's
// cancel_reason; the backend cancels, releases stock, queues the refund and
// tells the customer. "Items out of stock" then asks which items are missing,
// so those products are switched off and the next customer can't order them.

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { STORE_REJECT_REASONS } from '@gloceries/shared';
import type { OrderLineItem } from '../screens/orders/data';

const OUT_OF_STOCK = 'store_out_of_stock';

export function RejectReasonList({ busy, items = [], onPick, onBack }: {
  busy: boolean;
  items?: readonly Pick<OrderLineItem, 'productId' | 'name'>[];
  onPick: (code: string, outOfStockProductIds: string[]) => void;
  onBack: () => void;
}) {
  const [pickingItems, setPickingItems] = useState(false);
  const [missing, setMissing] = useState<ReadonlySet<string>>(new Set());
  // One row per product: two cuts of the same fish are one stock switch.
  const products = [...new Map(items.filter(item => item.productId).map(item => [item.productId, item])).values()];

  if (pickingItems) {
    const toggle = (productId: string) => setMissing(current => {
      const next = new Set(current);
      if (!next.delete(productId)) next.add(productId);
      return next;
    });
    return (
      <View className="w-full gap-2">
        <Text className="text-center text-base font-medium text-ink">Which items are out of stock?</Text>
        <Text className="text-center text-[13px] text-ink/50">They will be hidden from customers until you turn them back on in Inventory.</Text>
        {products.map(item => {
          const checked = missing.has(item.productId);
          return (
            <Pressable
              key={item.productId}
              disabled={busy}
              onPress={() => toggle(item.productId)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked, disabled: busy }}
              className={`w-full flex-row items-center gap-3 rounded-2xl border px-4 py-3 ${checked ? 'border-danger bg-danger/5' : 'border-gray-200 bg-white'}`}
            >
              <View className={`h-5 w-5 items-center justify-center rounded-md border-2 ${checked ? 'border-danger bg-danger' : 'border-gray-300'}`}>
                {checked && <Text className="text-[12px] font-bold text-white">✓</Text>}
              </View>
              <Text className="flex-1 text-base text-ink" numberOfLines={2}>{item.name}</Text>
            </Pressable>
          );
        })}
        <Pressable
          disabled={busy || missing.size === 0}
          onPress={() => onPick(OUT_OF_STOCK, [...missing])}
          accessibilityRole="button"
          className="mt-1 w-full items-center rounded-full bg-danger py-3"
          style={{ opacity: busy || missing.size === 0 ? 0.5 : 1 }}
        >
          <Text className="text-base font-medium text-white">Reject order</Text>
        </Pressable>
        <Pressable disabled={busy} onPress={() => setPickingItems(false)} accessibilityRole="button" className="w-full items-center py-2">
          <Text className="text-sm font-medium text-ink/50">Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="w-full gap-2">
      <Text className="text-center text-base font-medium text-ink">Why are you rejecting this order?</Text>
      {STORE_REJECT_REASONS.map((option) => (
        <Pressable
          key={option.code}
          disabled={busy}
          onPress={() => (option.code === OUT_OF_STOCK && products.length ? setPickingItems(true) : onPick(option.code, []))}
          accessibilityRole="button"
          className="w-full items-center rounded-full border border-gray-200 bg-white py-3"
          style={({ pressed }) => ({ opacity: pressed || busy ? 0.6 : 1 })}
        >
          <Text className="text-base font-medium text-ink">{option.label}</Text>
        </Pressable>
      ))}
      <Pressable disabled={busy} onPress={onBack} accessibilityRole="button" className="w-full items-center py-2">
        <Text className="text-sm font-medium text-ink/50">Back</Text>
      </Pressable>
    </View>
  );
}
