// "Why are you rejecting this order?" — shared by the new-order alert and
// Order detail. The picked STORE_REJECT_REASONS code is stored as the order's
// cancel_reason; the backend cancels, releases stock, queues the refund and
// tells the customer.

import { Pressable, Text, View } from 'react-native';
import { STORE_REJECT_REASONS } from '@gloceries/shared';

export function RejectReasonList({ busy, onPick, onBack }: { busy: boolean; onPick: (code: string) => void; onBack: () => void }) {
  return (
    <View className="w-full gap-2">
      <Text className="text-center text-base font-medium text-ink">Why are you rejecting this order?</Text>
      {STORE_REJECT_REASONS.map((option) => (
        <Pressable
          key={option.code}
          disabled={busy}
          onPress={() => onPick(option.code)}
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
