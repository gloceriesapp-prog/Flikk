// The account check failed and nothing is saved on this device: retry, never
// send the owner to signup. RootNavigator also retries on its own.
import { Pressable, Text, View } from 'react-native';

export function StatusUnavailableScreen({ onRetry, onLogOut }: { onRetry: () => void; onLogOut: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-white px-8">
      <Text accessibilityRole="header" className="text-center text-[20px] font-semibold text-black">Couldn’t check your account</Text>
      <Text className="text-center text-[14px] leading-[20px] text-black/60">Check your internet connection. We’ll keep trying.</Text>
      <Pressable onPress={onRetry} accessibilityRole="button" className="min-h-[48px] w-full items-center justify-center rounded-full bg-ink">
        <Text className="text-[16px] font-semibold text-white">Retry</Text>
      </Pressable>
      <Pressable onPress={onLogOut} accessibilityRole="button" hitSlop={8} className="min-h-[44px] justify-center">
        <Text className="text-[14px] font-medium text-black/60">Log out</Text>
      </Pressable>
    </View>
  );
}
