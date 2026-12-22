import { LocalizedText as Text } from "../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../features/language/translate";
// The actual visual ErrorBoundary.tsx renders on an uncaught render error.
// Same white background HomeScreen.tsx's
// own root uses (not colors.mist) per an explicit ask. The dev-only raw
// stack-trace box is gone — still logged to Metro/device console via
// ErrorBoundary's own componentDidCatch, just not rendered on screen
// anymore.

import { AlertCircleIcon } from '@hugeicons/core-free-icons';
import { Pressable, View } from 'react-native';
import { AppIcon } from './AppIcon';
import { colors } from '../theme/tokens';

interface Props {
  onReset: () => void;
}

export function ErrorFallback({ onReset }: Props) {
  useLanguageRender();
  return (
    <View className="flex-1 items-center justify-center bg-white px-8">
      <View className="h-20 w-20 items-center justify-center rounded-full" style={{ backgroundColor: `${colors.danger}14` }}>
        <AppIcon icon={AlertCircleIcon} size={38} color={colors.danger} strokeWidth={1.8} />
      </View>

      <Text className="mt-6 text-center text-[22px] font-bold text-ink">{translateUI("ui.ab827e3fe17da220", undefined, "Something went wrong")}</Text>
      <Text className="mt-2 text-center text-[15px] leading-6 text-ink/55">{translateUI("ui.73fe8b3042376035", undefined, "That's on us, not you. Try again in a moment.")}</Text>

      <Pressable
        onPress={onReset}
        className="mt-8 w-full items-center rounded-2xl bg-ink py-4 shadow-lg shadow-black/20"
        style={{ borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' }}
      >
        <Text className="text-[15px] font-semibold text-white">{translateUI("ui.df0fe9e00d354b01", undefined, "Try Again")}</Text>
      </Pressable>
    </View>
  );
}
