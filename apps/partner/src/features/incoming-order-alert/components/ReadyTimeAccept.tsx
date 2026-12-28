// Accepting a meat or fish order: the shop says when it will be ready. The
// rider is called shortly before that, so the choice matters.
import { Pressable, Text, View } from 'react-native';

export const READY_MINUTES = [15, 25, 35] as const;

export function ReadyTimeAccept({ onAccept, disabled }: { onAccept: (readyMinutes: number) => void; disabled?: boolean }) {
  return (
    <View className="w-full gap-2">
      <Text className="text-center text-[13px] font-medium text-black/60">Accept: meat or fish ready in</Text>
      <View className="flex-row gap-2">
        {READY_MINUTES.map((minutes) => (
          <Pressable
            key={minutes}
            onPress={() => onAccept(minutes)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`Accept, ready in ${minutes} minutes`}
            accessibilityState={{ disabled }}
            className="min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[#00a63e] px-1 py-3"
            style={{ opacity: disabled ? 0.65 : 1 }}
          >
            <Text className="text-center text-[15px] font-semibold text-white">{minutes} min</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
