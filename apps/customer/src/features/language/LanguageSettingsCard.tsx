import { LocalizedText as Text } from './LocalizedText';
import { translateUI, useLanguageRender } from './translate';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { TranslateLanguageIcon } from '../../components/icons/TranslateLanguageIcon';
import { IconlyArrowRight } from '../../components/icons/iconly';
import { useAuthStore } from '../../store/useAuthStore';
import { APP_FONT } from '../../theme/fonts';
import { LANGUAGE_OPTIONS, LanguagePopover, type LanguageAnchor } from './LanguagePopover';
import { useLanguageStore } from './store';

export function LanguageSettingsCard({ embedded = false }: { embedded?: boolean }) {
  useLanguageRender();
  const locale = useLanguageStore((s) => s.locale);
  const [anchor, setAnchor] = useState<LanguageAnchor | null>(null);
  const selected = LANGUAGE_OPTIONS.find((row) => row.code === locale) ?? LANGUAGE_OPTIONS[0];
  return (
    <View className={embedded ? 'overflow-hidden rounded-[18px] bg-white' : 'rounded-3xl bg-white px-4 py-2'}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={translateUI('ui.b8352b44a588721c', undefined, 'App language')}
        onPress={(e) =>
          setAnchor({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, width: 44, height: 44 })
        }
        className={embedded ? 'min-h-[54px] flex-row items-center px-4 py-3 active:bg-[#F7F7FA]' : 'min-h-[52px] flex-row items-center gap-3'}
      >
        <View style={embedded ? { width: 26, alignItems: 'center', marginRight: 12 } : undefined}>
          <TranslateLanguageIcon size={embedded ? 20 : 22} />
        </View>
        {/* Bilingual on purpose: findable whichever language is on. */}
        <Text
          className="flex-1 text-[15px] text-[#1C1F26]"
          style={{ fontFamily: APP_FONT.semibold, includeFontPadding: false }}
        >
          Language / ಭಾಷೆ
        </Text>
        <Text
          className="text-[14px] text-[#6E727B]"
          style={{ fontFamily: APP_FONT.medium, includeFontPadding: false, marginRight: embedded ? 6 : 0 }}
        >
          {selected.nativeName}
        </Text>
        {embedded ? <IconlyArrowRight size={16} color="#A0A4AC" /> : null}
      </Pressable>
      {anchor && (
        <LanguagePopover
          anchor={anchor}
          selected={locale}
          onSelect={(code) => {
            useLanguageStore.getState().select(code, useAuthStore.getState().customerId);
            setAnchor(null);
          }}
          onClose={() => setAnchor(null)}
        />
      )}
    </View>
  );
}
