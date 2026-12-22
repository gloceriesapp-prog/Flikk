import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../language/LocalizedText";
import { translateUI, useLanguageRender } from "../../language/translate";
import { useState } from 'react';
import {  } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiError } from '../../../api/client';
import type { CustomerOnboardingParamList } from '../CustomerOnboardingNavigator';
import { ProfileSetupLayout } from '../components/ProfileSetupLayout';
import { useCustomerOnboarding, useSaveCustomerOnboarding } from '../useCustomerOnboarding';
import { customerAge } from '../validation';

export function CustomerAgeScreen({ navigation }: NativeStackScreenProps<CustomerOnboardingParamList, 'CustomerAge'>) {
  useLanguageRender();
  const { data } = useCustomerOnboarding();
  const [value, setValue] = useState(data?.age?.toString() ?? '');
  const age = customerAge(value);
  const save = useSaveCustomerOnboarding();
  const submit = async () => {
    if (age === null || save.isPending) return;
    try { await save.mutateAsync({ age }); } catch { /* Keep the value for retry. */ }
    // Server completion updates the root gate; the normal app resumes there.
  };
  const error = save.isError ? save.error instanceof ApiError ? save.error.message : 'Could not save your age. Please try again.'
    : value && age === null ? 'Enter an age between 1 and 120.' : undefined;
  return <ProfileSetupLayout step={2} title={translateUI("ui.9b181de483e0da61", undefined, "How old are you?")} description={translateUI("ui.e8003b7de7cc3302", undefined, "Enter your age in completed years. Just one last step.")}
    onBack={() => navigation.popTo('CustomerName')} onContinue={() => void submit()} pending={save.isPending} disabled={age === null} error={error}>
    <Text className="mb-2.5 text-[15px] font-semibold text-ink">{translateUI("ui.f74dd4ea4e7a9420", undefined, "Your age")}</Text>
    <TextInput accessibilityLabel={translateUI("ui.f74dd4ea4e7a9420", undefined, "Your age")} value={value} onChangeText={text => { setValue(text); save.reset(); }}
      placeholder={translateUI("ui.7706ca663d9b2e38", undefined, "Age in years")} placeholderTextColor="#9097A2" maxLength={3} autoFocus keyboardType="number-pad"
      returnKeyType="done" onSubmitEditing={() => void submit()} editable={!save.isPending}
      className="rounded-[18px] border border-[#E5E8EE] bg-[#F8F9FB] px-4 py-4 text-[17px] font-medium text-ink" />
  </ProfileSetupLayout>;
}
