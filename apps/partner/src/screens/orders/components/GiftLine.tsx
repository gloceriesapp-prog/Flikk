import { Text, View } from 'react-native';

// Free welcome gift paid for by Gloceries: packed with the order, ₹0.
export function GiftLine({ item }: { item?: string }) {
  if (!item) return null;
  return (
    <View testID="order-gift-line" className="mt-2 flex-row items-center gap-3 rounded-2xl bg-[#EEF7DC] px-3 py-2.5">
      <View className="flex-1">
        <Text className="text-[14px] font-semibold text-ink">1x {item}</Text>
        <Text className="text-[12px] font-medium text-ink/70">Free gift from Gloceries. Pack it with this order.</Text>
      </View>
      <Text className="text-[14px] font-semibold text-ink">₹0</Text>
    </View>
  );
}
