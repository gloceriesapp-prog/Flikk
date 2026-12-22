import { LocalizedText as Text } from '../language/LocalizedText';
import { useLanguageRender } from '../language/translate';
// Takes the active tracker's place above the bottom nav once the order is
// delivered: "Order delivered!" with five stars. A star (or the card) opens
// the existing rating dialog with that score picked; × closes the card for
// good. It also closes on its own once rated or when its window runs out
// (deliveryToRate.ts). Later in the dialog keeps the card for that window.

import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { IconlyStar } from '../../components/icons/IconlyStar';
import { IconlyClose } from '../../components/icons/IconlyClose';
import { IconlyDeliveryBox } from '../../components/icons/IconlyDeliveryBox';
import { RateOrderModal } from '../../screens/purchase/components/RateOrderModal';
import type { PurchaseOrder } from '../../screens/purchase/data';
import { DockFrame } from './DockFrame';
import { useRateCardDismissals } from './useRateCardDismissals';

const STARS = [1, 2, 3, 4, 5] as const;
const STAR_GOLD = '#F5A623';

export function RateDeliveryBar({ order, onHeightChange, navigationBarHeight }: { order: PurchaseOrder; onHeightChange?: (height: number) => void; navigationBarHeight?: number }) {
  useLanguageRender();
  const dismiss = useRateCardDismissals(state => state.dismiss);
  // null = dialog closed; otherwise the score it opens with (0 = none yet).
  const [opening, setOpening] = useState<number | null>(null);

  return (
    <DockFrame navigationBarHeight={navigationBarHeight}>
      <Pressable
        onLayout={event => onHeightChange?.(event.nativeEvent.layout.height)}
        accessibilityRole="button"
        accessibilityLabel={`Order delivered. Rate your order from ${order.storeName}`}
        onPress={() => setOpening(0)}
        className="w-full flex-row items-center gap-2.5 self-center rounded-[17px] bg-white px-2.5 py-[7px] active:opacity-90"
        style={{ maxWidth: 340, borderWidth: 1, borderColor: 'rgba(0, 0, 0, 0.24)' }}
      >
        <View className="h-11 w-11 items-center justify-center rounded-[11px] bg-[#E8F6EF]">
          <IconlyDeliveryBox size={24} color="#2E9E77" active />
        </View>

        <View className="min-w-0 flex-1">
          <Text numberOfLines={1} className="text-[15px] font-bold leading-[19px] text-ink">Order delivered!</Text>
          <View className="mt-0.5 flex-row items-center gap-1">
            {STARS.map(score => (
              <Pressable key={score} hitSlop={4} accessibilityRole="button" accessibilityLabel={`Rate ${score} out of 5`}
                onPress={() => setOpening(score)}>
                <IconlyStar size={18} color={STAR_GOLD} />
              </Pressable>
            ))}
            <Text numberOfLines={1} className="ml-1 flex-1 text-[12px] font-medium text-ink/60">Rate delivery</Text>
          </View>
        </View>

        <Pressable hitSlop={10} accessibilityRole="button" accessibilityLabel="Close" onPress={() => dismiss(order.orderId)}
          className="h-8 w-8 items-center justify-center rounded-full bg-[#F3F4F6]">
          <IconlyClose size={16} color="#454C45" />
        </Pressable>
      </Pressable>

      {opening !== null && (
        <RateOrderModal key={opening} orderId={order.orderId} storeName={order.storeName}
          initialScore={opening} onClose={() => setOpening(null)} />
      )}
    </DockFrame>
  );
}
