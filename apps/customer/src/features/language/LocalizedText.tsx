import { forwardRef } from 'react';
import {
  Text as NativeText,
  TextInput as NativeInput,
  StyleSheet,
  type TextProps,
  type TextInputProps,
} from 'react-native';
import { cssInterop } from 'nativewind';
import { useLocale } from './store';

export const REGIONAL_FONT_FILES = {
  'NotoKannada-400': require('../../../assets/fonts/noto/NotoSansKannada-400.ttf'),
  'NotoKannada-500': require('../../../assets/fonts/noto/NotoSansKannada-500.ttf'),
  'NotoKannada-600': require('../../../assets/fonts/noto/NotoSansKannada-600.ttf'),
  'NotoKannada-700': require('../../../assets/fonts/noto/NotoSansKannada-700.ttf'),
  'NotoDevanagari-400': require('../../../assets/fonts/noto/NotoSansDevanagari-400.ttf'),
  'NotoDevanagari-500': require('../../../assets/fonts/noto/NotoSansDevanagari-500.ttf'),
  'NotoDevanagari-600': require('../../../assets/fonts/noto/NotoSansDevanagari-600.ttf'),
  'NotoDevanagari-700': require('../../../assets/fonts/noto/NotoSansDevanagari-700.ttf'),
};
function regionalStyle(locale: string, style: TextProps['style']) {
  if (locale === 'en') return undefined;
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
    fontFamily: `Noto${locale === 'hi' ? 'Devanagari' : 'Kannada'}-${weight}`,
    fontWeight: 'normal' as const,
  };
}
export const LocalizedText = forwardRef<NativeText, TextProps>(function LocalizedText(
  { style, ...props },
  ref,
) {
  const locale = useLocale();
  return <NativeText ref={ref} {...props} style={[style, regionalStyle(locale, style)]} />;
});
export const LocalizedTextInput = forwardRef<NativeInput, TextInputProps>(
  function LocalizedTextInput({ style, ...props }, ref) {
    const locale = useLocale();
    return <NativeInput ref={ref} {...props} style={[style, regionalStyle(locale, style)]} />;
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
