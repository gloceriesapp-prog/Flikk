import { LocalizedText as Text, LocalizedTextInput as TextInput } from '../../language/LocalizedText';
import { translateUI, useLanguageRender } from '../../language/translate';
import { useRef, useState } from 'react';
import { ApiError } from '../../../api/client';
import { ProfileSetupLayout } from '../components/ProfileSetupLayout';
import { useCustomerOnboarding, useSaveCustomerOnboarding } from '../useCustomerOnboarding';
import { validCustomerEmail, validCustomerName } from '../validation';
import { APP_FONT } from '../../../theme/fonts';

export function CustomerNameScreen() {
  useLanguageRender();
  const { data } = useCustomerOnboarding();
  const [name, setName] = useState(data?.name ?? '');
  const [email, setEmail] = useState(data?.email ?? '');
  const emailInput = useRef<TextInput>(null);
  const submitting = useRef(false);
  const save = useSaveCustomerOnboarding();
  const valid = validCustomerName(name) && validCustomerEmail(email);
  const submit = async () => {
    if (!valid || submitting.current || save.isPending) return;
    submitting.current = true;
    try {
      await save.mutateAsync({ name: name.trim(), email: email.trim() || null });
    } catch { /* Keep both fields available for retry. */ }
    finally { submitting.current = false; }
  };
  return <ProfileSetupLayout title={translateUI('ui.d82e5fe24eed3db4', undefined, 'What should we call you?')}
    description="Add your name to finish setting up your account."
    onContinue={() => void submit()} pending={save.isPending} disabled={!valid}
    error={save.isError ? save.error instanceof ApiError ? save.error.message : 'Could not save your details. Please try again.' : undefined}>
    <Text className="mb-2.5 text-[15px] text-ink" style={{ fontFamily: APP_FONT.semibold }}>Your name</Text>
    <TextInput accessibilityLabel="Your name" value={name} onChangeText={value => { setName(value); save.reset(); }}
      placeholder="Enter your name" placeholderTextColor="#9097A2" maxLength={100} autoFocus autoCapitalize="words" autoComplete="name"
      returnKeyType="next" onSubmitEditing={() => emailInput.current?.focus()} editable={!save.isPending}
      className="rounded-[18px] border border-[#E5E8EE] bg-[#F8F9FB] px-4 py-4 text-[17px] text-ink" style={{ fontFamily: APP_FONT.medium }} />
    <Text className="mb-2.5 mt-6 text-[15px] text-ink" style={{ fontFamily: APP_FONT.semibold }}>Email (optional)</Text>
    <TextInput ref={emailInput} accessibilityLabel="Email (optional)" value={email} onChangeText={value => { setEmail(value); save.reset(); }}
      placeholder="Enter your email" placeholderTextColor="#9097A2" maxLength={254} autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address"
      returnKeyType="done" onSubmitEditing={() => void submit()} editable={!save.isPending}
      className="rounded-[18px] border border-[#E5E8EE] bg-[#F8F9FB] px-4 py-4 text-[17px] text-ink" style={{ fontFamily: APP_FONT.medium }} />
    {!!email.trim() && !validCustomerEmail(email) && <Text accessibilityRole="alert" className="mt-2 text-[13px] text-danger">Enter a valid email address, or leave it blank.</Text>}
  </ProfileSetupLayout>;
}
