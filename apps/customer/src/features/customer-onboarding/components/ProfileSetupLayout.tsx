import { LocalizedText as Text } from "../../language/LocalizedText";
import { translateUI, useLanguageRender } from "../../language/translate";
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenStatusBar } from '../../../components/ScreenStatusBar';
import { PrimaryButton } from '../../../components/PrimaryButton';
import { APP_FONT } from '../../../theme/fonts';

interface Props {
  title: string;
  description: string;
  children: ReactNode;
  onContinue: () => void;
  pending: boolean;
  disabled: boolean;
  error?: string;
}
// Fields scroll; Continue stays pinned just above the keyboard on both
// platforms (KeyboardStickyView), so it is always visible and tappable. The
// app is edge-to-edge on Android, where a height-based KeyboardAvoidingView
// left the button under the keyboard.
// Figtree faces are named directly: on Android a custom family plus a
// fontWeight can fall back to the system font.
export function ProfileSetupLayout({ title, description, children, onContinue, pending, disabled, error }: Props) {
  useLanguageRender();
  const insets = useSafeAreaInsets();
  return <View className="flex-1 bg-white">
    <ScreenStatusBar style="dark" />
    <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" bottomOffset={96} contentContainerStyle={{ flexGrow: 1 }}>
      <View className="flex-1 px-6 pb-6 pt-safe-offset-4">
        <Text accessibilityRole="header" className="mt-9 text-[28px] leading-[35px] text-ink" style={{ fontFamily: APP_FONT.bold }}>{title}</Text>
        <Text className="mt-3 text-[16px] leading-[23px] text-ink/60" style={{ fontFamily: APP_FONT.regular }}>{description}</Text>
        <View className="mt-8">{children}</View>
        {error ? <Text accessibilityRole="alert" className="mt-3 text-[14px] leading-5 text-danger" style={{ fontFamily: APP_FONT.medium }}>{error}</Text> : null}
      </View>
    </KeyboardAwareScrollView>
    <KeyboardStickyView offset={{ closed: 0, opened: insets.bottom }}>
      <View className="bg-white px-6 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 12) }}>
        <PrimaryButton label={pending ? translateUI("ui.23e39291d6135814", undefined, "Saving…") : translateUI("ui.31fbef162594de01", undefined, "Continue")} variant="blue"
          loading={pending} disabled={disabled || pending} onPress={onContinue} />
      </View>
    </KeyboardStickyView>
  </View>;
}
