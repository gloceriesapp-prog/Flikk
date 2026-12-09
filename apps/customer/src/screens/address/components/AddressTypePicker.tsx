import { LocalizedText as Text, LocalizedTextInput as TextInput } from "../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../features/language/translate";
// Home/Work/Other pills — picking "Other" reveals a free-text "Name this
// address" field instead of a permanently-visible one (same reveal-only-
// when-needed pattern apps/partner's own StoreCategoryPicker uses for its
// "Others" option) — Home and Work never need a custom name, only the
// genuine edge case does.

import { Briefcase01Icon, Home01Icon, Location04Icon } from '@hugeicons/core-free-icons';
import { Pressable, View } from 'react-native';
import { AppIcon } from '../../../components/AppIcon';
import { colors } from '../../../theme/tokens';

const PRESETS = [
  { value: 'Home', icon: Home01Icon },
  { value: 'Work', icon: Briefcase01Icon },
  { value: 'Other', icon: Location04Icon },
] as const;

interface Props {
  label: string;
  customName: string;
  onSelectPreset: (value: string) => void;
  onChangeCustomName: (value: string) => void;
}

export function AddressTypePicker({ label, customName, onSelectPreset, onChangeCustomName }: Props) {
  useLanguageRender();
  const isOther = label === 'Other';

  return (
    <View className="gap-2.5">
      <View className="flex-row overflow-hidden rounded-2xl p-1" style={{ backgroundColor: '#FAFAFA' }}>
        {PRESETS.map((preset) => {
          const isActive = preset.value === label;
          return (
            <Pressable
              key={preset.value}
              onPress={() => onSelectPreset(preset.value)}
              className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2.5"
              style={{ backgroundColor: isActive ? '#155DFC' : 'transparent' }}
            >
              <AppIcon icon={preset.icon} size={14} color={isActive ? '#FFFFFF' : colors.ink} />
              <Text className={`text-sm font-medium ${isActive ? 'text-white' : 'text-ink/60'}`}>{preset.value}</Text>
            </Pressable>
          );
        })}
      </View>

      {isOther && (
        <TextInput
          accessibilityLabel={translateUI("ui.688f10444a679a59", undefined, "Address name")}
          maxLength={40}
          value={customName}
          onChangeText={onChangeCustomName}
          placeholder={translateUI("ui.9c74fe1400e8d736", undefined, "Name this address, e.g. Friend's place")}
          placeholderTextColor="#9AA5A3"
          className="rounded-2xl border border-gray-200 px-4 py-3.5 text-base text-ink font-medium"
        />
      )}
    </View>
  );
}
