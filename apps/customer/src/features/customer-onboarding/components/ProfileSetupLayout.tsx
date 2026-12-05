import { LocalizedText as Text } from "../../language/LocalizedText";
import { translateUI, useLanguageRender } from "../../language/translate";
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { ScreenStatusBar } from '../../../components/ScreenStatusBar';
import { IconlyArrowLeft } from '../../../components/icons/iconly';
import { PrimaryButton } from '../../../components/PrimaryButton';

interface Props {
  step: 1 | 2;
  title: string;
  description: string;
  children: ReactNode;
  onBack?: () => void;
  onContinue: () => void;
  pending: boolean;
  disabled: boolean;
  error?: string;
}
export function ProfileSetupLayout({ step, title, description, children, onBack, onContinue, pending, disabled, error }: Props) {
  useLanguageRender();
  return <View className="flex-1 bg-white">
    <ScreenStatusBar style="dark" />
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1">
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View className="flex-1 px-6 pb-safe-offset-6 pt-safe-offset-4">
          <View className="h-11 flex-row items-center justify-between">
            {onBack ? <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.6aadac2f2b7a6b8e", undefined, "Go back")} disabled={pending} onPress={onBack} className="h-11 w-11 justify-center">
              <IconlyArrowLeft size={24} color="#111B13" />
            </Pressable> : <Text className="text-[16px] font-semibold text-[#155DFC]">{translateUI("ui.a3cb01d9a1c67472", undefined, "Gloceries")}</Text>}
            <Text className="text-[13px] font-medium text-ink/50">{translateUI("ui.474a987f3bbe57fe", undefined, "Step ")}{step} {translateUI("ui.d077eb30419bdb07", undefined, " of 2")}</Text>
          </View>
          <View className="mt-7 flex-row gap-2" accessible={false}>
            {[1, 2].map(item => <View key={item} className="h-1 flex-1 rounded-full" style={{ backgroundColor: item <= step ? '#155DFC' : '#E9EDF3' }} />)}
          </View>
          <Text accessibilityRole="header" className="mt-9 text-[28px] font-bold leading-[35px] text-ink">{title}</Text>
          <Text className="mt-3 text-[16px] leading-[23px] text-ink/60">{description}</Text>
          <View className="mt-8">{children}</View>
          {error ? <Text accessibilityRole="alert" className="mt-3 text-[14px] leading-5 text-danger">{error}</Text> : null}
          <View className="min-h-8 flex-1" />
          <PrimaryButton label={pending ? translateUI("ui.23e39291d6135814", undefined, "Saving…") : step === 2 ? translateUI("ui.0b754aff3ac085fb", undefined, "Let’s get started") : translateUI("ui.31fbef162594de01", undefined, "Continue")} variant="blue"
            loading={pending} disabled={disabled || pending} onPress={onContinue} />
          <Text className="mt-4 text-center text-[13px] leading-[19px] text-ink/45">{step === 1 ? translateUI("ui.aad19f73d656133c", undefined, "You can edit your name later in Profile.") : translateUI("ui.7661537604110946", undefined, "Your age stays private in your account.")}</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </View>;
}
