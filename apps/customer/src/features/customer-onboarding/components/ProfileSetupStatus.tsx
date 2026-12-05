import { LocalizedText as Text } from "../../language/LocalizedText";
import { translateUI, useLanguageRender } from "../../language/translate";
import { ActivityIndicator, Pressable, View } from 'react-native';

export function ProfileSetupStatus({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  useLanguageRender();
  return <View className="flex-1 items-center justify-center gap-4 bg-white px-8">
    {failed ? <>
      <Text accessibilityRole="header" className="text-center text-[22px] font-bold text-ink">{translateUI("ui.e618b8c7ec815ef6", undefined, "Let’s try that again")}</Text>
      <Text className="text-center text-[15px] leading-[22px] text-ink/60">{translateUI("ui.2bc0684bfe50e48d", undefined, "Could not load your account setup. Check your connection and retry.")}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.1e68fc79bf31c5ea", undefined, "Retry account setup")} onPress={onRetry} className="mt-2 rounded-2xl bg-[#155DFC] px-7 py-3.5">
        <Text className="text-[15px] font-semibold text-white">{translateUI("ui.942087cc2d41e013", undefined, "Retry")}</Text>
      </Pressable>
    </> : <><ActivityIndicator size="small" color="#155DFC" /><Text className="text-[15px] text-ink/60">{translateUI("ui.63c4d1d55d4e994c", undefined, "Getting your account ready…")}</Text></>}
  </View>;
}
