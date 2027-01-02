import { AppImage as Image } from '../../../components/AppImage';
// One line item, replicating the reference row: thumbnail, "Qtyx Name"
// title + unit subtitle on the left, line price on the right. No quantity
// stepper — this app only ever displays an order that's already placed,
// there's nothing here to adjust.

import { Text, View } from 'react-native';
import { useState } from 'react';
import { ShoppingBasket01Icon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../components/AppIcon';
import { colors } from '../../../theme/tokens';
import type { OrderLineItem } from '../../orders/data';

interface Props {
  item: OrderLineItem;
}

export function OrderDetailItemRow({ item }: Props) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <View className="flex-row items-center gap-3 py-2.5">
      {item.imageUrl && !imageFailed ? <Image source={{ uri: item.imageUrl }} onError={() => setImageFailed(true)} className="h-14 w-14 rounded-2xl bg-gray-50" resizeMode="cover" /> : (
        <View className="h-14 w-14 items-center justify-center rounded-2xl bg-gray-50"><AppIcon icon={ShoppingBasket01Icon} size={24} color={colors.ink} /></View>
      )}

      <View className="flex-1">
        <Text className="text-[15px] font-medium leading-5 text-ink" numberOfLines={2}>
          {item.quantity}x {item.name}
        </Text>
        <Text className="text-[14px] font-medium text-ink/60">{item.unit}</Text>
        {item.packingState === 'unavailable' && <Text className="text-[12px] font-semibold text-danger">Unavailable · removed</Text>}
      </View>

      <Text style={{ textDecorationLine: item.packingState === 'unavailable' ? 'line-through' : 'none' }} className="text-[15px] font-semibold text-ink">₹{item.price}</Text>
    </View>
  );
}
