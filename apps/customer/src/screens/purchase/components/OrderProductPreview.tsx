import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { View } from 'react-native';
import { AppImage } from '../../../components/AppImage';
import type { OrderItemSummary } from '../data';

const MAX_SLOTS = 5;

// Five equal cells fill the card. Large orders reserve the final cell
// for the exact number of product rows that are not pictured.
export function OrderProductPreview({ items }: { items: OrderItemSummary[] }) {
  useLanguageRender();
  if (items.length === 0) return null;
  const visible = items.slice(0, items.length > MAX_SLOTS ? MAX_SLOTS - 1 : MAX_SLOTS);
  const hiddenCount = items.length - visible.length;
  const usedSlots = visible.length + (hiddenCount > 0 ? 1 : 0);

  return (
    <View className="mt-3 flex-row gap-2" accessible accessibilityLabel={translateUI("ui.9989fa2d2cb9f15e", {value1: visible.map((item) => item.name).join(', '), value2: hiddenCount > 0 ? `, plus ${hiddenCount} more products` : ''}, "{value1}{value2}")}>
      {visible.map((item, index) => (
        <View key={`${item.productId}-${index}`} className="overflow-hidden rounded-xl border border-[#E9EBEF] bg-[#F7F8FA] p-1.5" style={{ flex: 1, minWidth: 0, aspectRatio: 1 }}>
          <AppImage source={{ uri: item.imageUri }} style={{ width: '100%', height: '100%' }} resizeMode="contain" transition={0} accessible={false} />
        </View>
      ))}
      {hiddenCount > 0 && (
        <View className="items-center justify-center rounded-xl border border-[#E2E6ED] bg-[#EEF0F4]" style={{ flex: 1, minWidth: 0, aspectRatio: 1 }}>
          <Text className="text-[16px] font-bold text-ink">+{hiddenCount}</Text>
        </View>
      )}
      {Array.from({ length: MAX_SLOTS - usedSlots }, (_, index) => <View key={`empty-${index}`} style={{ flex: 1 }} />)}
    </View>
  );
}
