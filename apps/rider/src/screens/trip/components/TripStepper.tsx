// "● Pickup ─── ○ Drop" pill floating over the map — which half of the trip
// the rider is on. Pickup stays filled once done so progress reads left→right.

import { Text, View } from 'react-native';
import { colors, shadow } from '../../../theme/tokens';

function Dot({ filled }: { filled: boolean }) {
  return (
    <View
      className="h-3 w-3 rounded-full border-2"
      style={{ borderColor: colors.primary, backgroundColor: filled ? colors.primary : '#FFFFFF' }}
    />
  );
}

export function TripStepper({ atDrop }: { atDrop: boolean }) {
  return (
    <View className="h-11 flex-row items-center gap-2 rounded-full bg-white px-4" style={shadow.chip}>
      <Dot filled />
      <Text className="text-[13px] font-bold text-ink">Pickup</Text>
      <View className="h-0.5 w-6" style={{ backgroundColor: atDrop ? colors.primary : '#D6E2FF' }} />
      <Dot filled={atDrop} />
      <Text className={`text-[13px] font-bold ${atDrop ? 'text-ink' : 'text-ink/45'}`}>Drop</Text>
    </View>
  );
}
