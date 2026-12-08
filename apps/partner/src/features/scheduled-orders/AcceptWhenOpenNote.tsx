import { Text, View } from 'react-native';
import { BRAND, BRAND_SOFT } from './colors';

// In place of Accept while the shop is closed: the order waits, and the
// phone rings when the shop opens.
export function AcceptWhenOpenNote({ large = false }: { large?: boolean }) {
  return (
    <View accessibilityRole="text" className={`w-full items-center justify-center rounded-xl px-4 ${large ? 'h-[62px] rounded-full' : 'min-h-[48px] py-3'}`}
      style={{ backgroundColor: BRAND_SOFT }}>
      <Text className={`${large ? 'text-[15px]' : 'text-[13.5px]'} font-semibold`} style={{ color: BRAND }}>
        Open your shop to accept this order
      </Text>
      <Text className="mt-0.5 text-[12px] font-medium" style={{ color: `${BRAND}B3` }}>
        {"We'll ring you when the shop opens"}
      </Text>
    </View>
  );
}
