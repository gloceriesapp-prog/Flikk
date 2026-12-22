import { brandColors } from '../../../theme/tokens';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useState } from 'react';
import { Pressable, View } from 'react-native';

export function WalletAccountForm({ walletName, onContinue, busy = false, buttonLabel = 'Continue with wallet' }: {
  walletName: string;
  onContinue: (contact: string) => void;
  busy?: boolean;
  buttonLabel?: string;
}) {
  useLanguageRender();
  const [phone, setPhone] = useState('');
  const [focused, setFocused] = useState(false);
  const valid = /^[6-9]\d{9}$/.test(phone);
  return <View className="mt-4 border-t border-[#EEEEF2] pt-4">
    <Text className="mb-2 text-[13px] font-medium text-ink/70">{translateUI("ui.b25c3b46427100ea", undefined, "Wallet mobile number")}</Text>
    <View className="min-h-[50px] flex-row items-center rounded-xl border bg-white" style={{ borderColor: focused ? '#171717' : '#D5D5DA' }}>
      <View className="border-r border-[#E5E5EA] px-3 py-2">
        <Text className="text-[15px] font-medium text-ink">+91</Text>
      </View>
      <TextInput accessibilityLabel={translateUI("ui.4735a04491f50e89", {value1: walletName}, "{value1} mobile number")} value={phone}
        onChangeText={text => setPhone(text.replace(/\D/g, '').slice(0, 10))}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        keyboardType="phone-pad" autoComplete="tel-national" textContentType="telephoneNumber"
        maxLength={10} editable={!busy} placeholder={translateUI("ui.733e61a4d6f0f21d", undefined, "Enter mobile number")} placeholderTextColor="#97979F"
        className="min-h-[50px] flex-1 px-3 text-[15px] font-medium text-ink" />
    </View>
    <Text className="mt-2 text-[12px] leading-[18px] text-ink/50">{translateUI("ui.101e33ba02123890", undefined, "Use your ")}{walletName} {translateUI("ui.889d0b7b53269585", undefined, " number. You’ll complete wallet verification at checkout before paying.")}</Text>
    <Pressable onPress={() => { if (valid && !busy) onContinue(`+91${phone}`); }}
      disabled={!valid || busy} accessibilityRole="button" accessibilityLabel={translateUI("ui.4040b7c06c4e8773", {value1: buttonLabel, value2: walletName}, "{value1} {value2}")}
      accessibilityState={{ disabled: !valid || busy, busy }}
      className="mt-3 min-h-[48px] items-center justify-center rounded-xl px-4 py-3"
      style={{ backgroundColor: valid && !busy ? brandColors.fill : brandColors.muted }}>
      <Text className="text-[15px] font-semibold text-white">{busy ? translateUI("ui.4660a983366f7101", undefined, "Please wait…") : buttonLabel}</Text>
    </Pressable>
  </View>;
}
