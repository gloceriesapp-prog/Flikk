import { LocalizedText as Text } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Collapsible "Total Amount" row, sitting right below CheckoutHeader —
// same reference layout as a real checkout's amount summary (rounded pill,
// chevron, right-aligned total), but this app's own white/black palette
// instead of the reference's blue-on-lavender, per an explicit ask. Tapping
// the chevron expands the real cart contents (name/qty/line total) below
// it, in a Modal + slide sheet — so a customer about to pay ₹X can verify
// exactly what they're paying for without leaving this screen.

import { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { RupeePrice } from '../../../components/RupeePrice';
import { ArrowDown01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { colors } from '../../../theme/tokens';
import type { CartItem } from '../../../store/useCartStore';

interface Props {
  items: CartItem[];
  totalPrice: number;
}

export function TotalAmountCard({ items, totalPrice }: Props) {
  useLanguageRender();
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setExpanded(true)}
        className="flex-row items-center justify-between rounded-2xl bg-white px-4 py-3.5"
      >
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[15px] font-semibold text-ink">{translateUI("ui.809d0fb61b4acec4", undefined, "Total Amount")}</Text>
          <AppIcon icon={ArrowDown01Icon} size={16} color={colors.ink} />
        </View>
        <RupeePrice amount={totalPrice} size={15} />
      </Pressable>

      <Modal visible={expanded} transparent animationType="slide" statusBarTranslucent onRequestClose={() => setExpanded(false)}>
        <Pressable className="flex-1 justify-end bg-black/50" onPress={() => setExpanded(false)}>
          <Pressable onPress={(e) => e.stopPropagation()} className="rounded-t-3xl bg-white px-5 pb-safe-offset-4 pt-4" style={{ maxHeight: '75%' }}>
            <View className="mb-3 flex-row items-center justify-between">
              <Text className="text-lg font-medium text-ink">{translateUI("ui.46bb669f4bac5d0a", undefined, "Order Summary")}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.b36be4ade296f838", undefined, "Close order summary")} onPress={() => setExpanded(false)} hitSlop={10} className="h-9 w-9 items-center justify-center rounded-full bg-gray-100">
                <AppIcon icon={Cancel01Icon} size={16} color={colors.ink} />
              </Pressable>
            </View>

            <ScrollView contentContainerClassName="gap-3 pb-2" showsVerticalScrollIndicator={false}>
              {items.map((item) => (
                <View key={item.id} className="flex-row items-center justify-between gap-3">
                  <View className="flex-1">
                    <Text className="text-[14.5px] font-medium text-ink" numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text className="mt-0.5 text-[12.5px] text-ink/50">
                      {item.quantity} × ₹{item.price}
                      {item.weight ? translateUI("ui.f6b53f9c8ab3ef67", {value1: item.weight}, " · {value1}") : ''}
                    </Text>
                  </View>
                  <RupeePrice amount={item.price * item.quantity} size={14.5} />
                </View>
              ))}
            </ScrollView>

            <View className="mt-3 flex-row items-center justify-between border-t border-mist pt-3">
              <Text className="text-[15px] font-semibold text-ink">{translateUI("ui.c9b3c38247f744e1", undefined, "Total")}</Text>
              <RupeePrice amount={totalPrice} size={15} />
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
