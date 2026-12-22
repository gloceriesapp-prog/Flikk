import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../language/LocalizedText";
import { translateUI, useLanguageRender } from "../../language/translate";
import { LanguageSettingsCard } from '../../language/LanguageSettingsCard';
import { useState } from 'react';
import {  } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiError } from '../../../api/client';
import type { CustomerOnboardingParamList } from '../CustomerOnboardingNavigator';
import { ProfileSetupLayout } from '../components/ProfileSetupLayout';
import { useCustomerOnboarding, useSaveCustomerOnboarding } from '../useCustomerOnboarding';
import { validCustomerName } from '../validation';

export function CustomerNameScreen({ navigation }: NativeStackScreenProps<CustomerOnboardingParamList, 'CustomerName'>) {
  useLanguageRender();
  const { data } = useCustomerOnboarding();
  const [name, setName] = useState(data?.name ?? '');
  const save = useSaveCustomerOnboarding();
  const valid = validCustomerName(name);
  const submit = async () => {
    if (!valid || save.isPending) return;
    try {
      const state = await save.mutateAsync({ name: name.trim() });
      if (state.required && state.step === 'age') navigation.navigate('CustomerAge');
    } catch { /* The retained form and inline error provide a safe retry. */ }
  };
  return <ProfileSetupLayout step={1} title={translateUI("ui.d82e5fe24eed3db4", undefined, "What should we call you?")} description={translateUI("ui.d6db0df1a8ed2682", undefined, "Add your name to finish setting up your Gloceries account.")}
    onContinue={() => void submit()} pending={save.isPending} disabled={!valid}
    error={save.isError ? save.error instanceof ApiError ? save.error.message : 'Could not save your name. Please try again.' : undefined}>
    <LanguageSettingsCard />
    <Text className="mb-2.5 text-[15px] font-semibold text-ink">{translateUI("ui.2c6b2e253c01fb2e", undefined, "Your name")}</Text>
    <TextInput accessibilityLabel={translateUI("ui.2c6b2e253c01fb2e", undefined, "Your name")} value={name} onChangeText={value => { setName(value); save.reset(); }}
      placeholder={translateUI("ui.0421de120444dad3", undefined, "Enter your name")} placeholderTextColor="#9097A2" maxLength={100} autoFocus autoCapitalize="words" autoComplete="name"
      returnKeyType="next" onSubmitEditing={() => void submit()} editable={!save.isPending}
      className="rounded-[18px] border border-[#E5E8EE] bg-[#F8F9FB] px-4 py-4 text-[17px] font-medium text-ink" />
  </ProfileSetupLayout>;
}
