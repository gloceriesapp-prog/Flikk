import { LocalizedText as Text } from './LocalizedText';
import { translateUI, useLanguageRender } from './translate';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { LOCALES } from '../../../../../packages/localization/config.cjs';
import { TranslateLanguageIcon } from '../../components/icons/TranslateLanguageIcon';
import { useAuthStore } from '../../store/useAuthStore';
import { LanguagePopover, type LanguageAnchor } from './LanguagePopover';
import { useLanguageStore } from './store';
export function LanguageSettingsCard() {
  useLanguageRender();
  const locale = useLanguageStore((s) => s.locale);
  const [anchor, setAnchor] = useState<LanguageAnchor | null>(null);
  const selected = LOCALES.find((row) => row.code === locale)!;
  return (
    <View className="rounded-3xl bg-white px-4 py-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={translateUI('ui.b8352b44a588721c', undefined, 'App language')}
        onPress={(e) =>
          setAnchor({ x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, width: 44, height: 44 })
        }
        className="min-h-[52px] flex-row items-center gap-3"
      >
        <TranslateLanguageIcon size={22} />
        {/* Bilingual on purpose: findable whichever language is on. */}
        <Text className="flex-1 text-[15px] font-semibold text-ink">Language / ಭಾಷೆ</Text>
        <Text className="text-[14px] text-ink/70">{selected.nativeName}</Text>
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
