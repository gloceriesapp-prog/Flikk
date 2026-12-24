import { useState } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

// Outlined input with the label inside the box; it moves onto the border
// once the field is focused or filled (the common card-form pattern).
// The label is also the accessibility label, never the typed value.
export function OutlinedField({ label, error, value, onBlur, onFocus, ...input }: TextInputProps & { label: string; error?: string | null; value: string }) {
  const [focused, setFocused] = useState(false);
  const raised = focused || value.length > 0;
  const color = error ? '#DC2626' : focused ? '#1E5B33' : '#9CA3AF';
  return (
    <View>
      <View style={{ borderColor: error ? '#DC2626' : focused ? '#1E5B33' : '#D1D5DB', borderWidth: focused || error ? 1.5 : 1 }}
        className="h-[60px] justify-center rounded-xl bg-white px-4">
        <Text pointerEvents="none" numberOfLines={1}
          style={raised ? { position: 'absolute', top: -9, left: 12, paddingHorizontal: 4, fontSize: 12, color, backgroundColor: '#FFFFFF' }
            : { position: 'absolute', left: 16, right: 16, fontSize: 16, color: '#9CA3AF' }}>
          {label}
        </Text>
        <TextInput {...input} value={value} accessibilityLabel={label}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          style={{ fontSize: 16, color: '#111111', paddingVertical: 0, fontVariant: ['tabular-nums'] }} />
      </View>
      {!!error && <Text accessibilityLiveRegion="polite" className="ml-1 mt-1 text-xs text-red-600">{error}</Text>}
    </View>
  );
}
