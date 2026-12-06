import { forwardRef } from 'react';
import {
  Text as NativeText,
  TextInput as NativeInput,
  StyleSheet,
  type TextProps,
  type TextInputProps,
} from 'react-native';
import { cssInterop } from 'nativewind';

export const REGIONAL_FONT_FILES = {
  'NotoKannada-400': require('../../../assets/fonts/noto/NotoSansKannada-400.ttf'),
  'NotoKannada-500': require('../../../assets/fonts/noto/NotoSansKannada-500.ttf'),
  'NotoKannada-600': require('../../../assets/fonts/noto/NotoSansKannada-600.ttf'),
  'NotoKannada-700': require('../../../assets/fonts/noto/NotoSansKannada-700.ttf'),
};
const KANNADA = /[\u0C80-\u0CFF]/;
function kannadaChildren(children: TextProps['children']): boolean {
  return typeof children === 'string'
    ? KANNADA.test(children)
    : Array.isArray(children) && children.some((c) => typeof c === 'string' && KANNADA.test(c));
}
// Only Kannada strings (product titles, typed text) switch to the Kannada face;
// size, line height and colour come from the caller unchanged.
function regionalStyle(kannada: boolean, style: TextProps['style']) {
  if (!kannada) return undefined;
  const flat = StyleSheet.flatten(style) ?? {};
  const family = flat.fontFamily ?? '';
  if (family.startsWith('Noto')) return undefined;
  const requested =
    Number(flat.fontWeight) ||
    (/ExtraBold|Bold/.test(family)
      ? 700
      : /SemiBold/.test(family)
        ? 600
        : /Medium/.test(family)
          ? 500
          : 400);
  const weight = requested >= 700 ? 700 : requested >= 600 ? 600 : requested >= 500 ? 500 : 400;
  // NativeWind's explicit Gilroy family is replaced last. Monetary PriceText
  // deliberately continues to use the native Text and its existing numeral face.
  return {
    fontFamily: `NotoKannada-${weight}`,
    fontWeight: 'normal' as const,
  };
}
export const LocalizedText = forwardRef<NativeText, TextProps>(function LocalizedText(
  { style, ...props },
  ref,
) {
  return (
    <NativeText
      ref={ref}
      {...props}
      style={[style, regionalStyle(kannadaChildren(props.children), style)]}
    />
  );
});
export const LocalizedTextInput = forwardRef<NativeInput, TextInputProps>(
  function LocalizedTextInput({ style, ...props }, ref) {
    const kannada = KANNADA.test(props.value ?? props.defaultValue ?? '');
    return <NativeInput ref={ref} {...props} style={[style, regionalStyle(kannada, style)]} />;
  },
);
cssInterop(LocalizedText, { className: 'style' });
cssInterop(LocalizedTextInput, { className: 'style' });
// Preserve React Native's instance types for existing forwarded refs.
// Type/value merging preserves the native instance-ref API.
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type LocalizedTextInput = NativeInput;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export type LocalizedText = NativeText;
