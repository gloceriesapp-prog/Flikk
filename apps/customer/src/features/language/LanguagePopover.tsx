import { LocalizedText as Text } from './LocalizedText';
import { translateUI, useLanguageRender } from './translate';
import { CUSTOMER_LOCALES } from './store';
import { LOCALES, type Locale } from '../../../../../packages/localization/config.cjs';
import { Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// English and Kannada only (store.ts CUSTOMER_LOCALES).
export const LANGUAGE_OPTIONS = LOCALES.filter((row) => CUSTOMER_LOCALES.includes(row.code));
export type LanguageOption = Locale;
export interface LanguageAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Shared immediate language selection; preference persistence is owned by the store.
export function LanguagePopover({
  anchor,
  selected,
  onSelect,
  onClose,
}: {
  anchor: LanguageAnchor;
  selected: LanguageOption;
  onSelect: (language: LanguageOption) => void;
  onClose: () => void;
}) {
  useLanguageRender();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const panelWidth = Math.min(192, width - 32);
  const left = Math.max(16, Math.min(anchor.x - panelWidth - 10, width - panelWidth - 16));
  const maxHeight = Math.max(120, height - insets.top - insets.bottom - 32);
  const top = Math.max(
    insets.top + 8,
    Math.min(anchor.y - 12, height - insets.bottom - Math.min(284, maxHeight) - 16),
  );
  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View accessibilityViewIsModal style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translateUI(
            'ui.e15483771cba37a8',
            undefined,
            'Close language options',
          )}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.panel, { top, left, width: panelWidth, maxHeight }]}>
          <ScrollView bounces={false} showsVerticalScrollIndicator={false}>
            <Text
              accessibilityRole="header"
              className="px-3 pb-3 pt-2 text-[15px] font-semibold text-ink"
            >
              {translateUI('ui.bba5b40bdd28c66e', undefined, 'Choose language')}
            </Text>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel={translateUI('ui.7af104f7d3e9d712', undefined, 'Language options')}
            >
              {LANGUAGE_OPTIONS.map((language) => {
                const active = selected === language.code;
                return (
                  <Pressable
                    key={language.code}
                    accessibilityRole="radio"
                    accessibilityLabel={language.name}
                    accessibilityState={{ checked: active }}
                    onPress={() => onSelect(language.code)}
                    className={`mb-1 min-h-[46px] flex-row items-center justify-between rounded-xl px-3 py-3 active:opacity-70 ${active ? 'bg-[#EDF4FF]' : 'bg-white'}`}
                  >
                    <Text
                      style={language.script === 'Kannada' ? { fontFamily: 'NotoKannada-500' } : language.script === 'Devanagari' ? { fontFamily: 'NotoDevanagari-500' } : undefined}
                      className={`text-[15px] font-medium ${active ? 'text-[#155DFC]' : 'text-ink/80'}`}
                    >
                      {language.nativeName}
                    </Text>
                    <View style={[styles.radio, active && styles.activeRadio]}>
                      {active && <View style={styles.radioDot} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.08)' },
  panel: {
    position: 'absolute',
    borderRadius: 20,
    padding: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9EDF3',
    shadowColor: '#172B4D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 10,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#D4DAE4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeRadio: { borderColor: '#155DFC' },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#155DFC' },
});
