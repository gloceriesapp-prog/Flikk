// "Continue trip" — shown on Home while an order is in hand, so the rider is
// always one tap from the trip screen (even after going offline mid-trip).
// Renders nothing when nothing is in hand.

import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronRight, Package } from 'lucide-react-native';
import { useRiderOrdersStore } from '../../../store/useRiderOrdersStore';
import { colors } from '../../../theme/tokens';
import type { AppStackParamList } from '../../../navigation/types';

export function ContinueTripBar() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const first = useRiderOrdersStore((s) => s.activeOrders[0]);
  if (!first) return null;
  const atDrop = first.status !== 'assigned';
  return (
    <Pressable
      onPress={() => navigation.navigate('Trip', { orderId: first.id })}
      accessibilityRole="button"
      className="flex-row items-center gap-3 rounded-2xl px-4 py-3.5"
      style={({ pressed }) => ({ backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 })}
    >
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-white/20">
        <Package size={20} color="#FFFFFF" strokeWidth={2} />
      </View>
      <View className="flex-1">
        <Text className="text-[16px] font-bold text-white">Continue trip</Text>
        <Text className="text-[13px] font-medium text-white/80" numberOfLines={1}>
          {atDrop ? `Drop to ${first.customerName}` : `Pick up at ${first.storeName}`}
        </Text>
      </View>
      <ChevronRight size={20} color="#FFFFFF" strokeWidth={2} />
    </Pressable>
  );
}
