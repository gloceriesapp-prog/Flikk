import { translateUI, useLanguageRender } from "../../../features/language/translate";
import { useLanguageStore } from '../../../features/language/store';
import { useAuthStore } from '../../../store/useAuthStore';
import { useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { HeartIcon } from '@hugeicons/core-free-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCampaignTintStore } from '../campaign-cards/campaignTintStore';
import { AppIcon } from '../../../components/AppIcon';
import { TranslateLanguageIcon } from '../../../components/icons/TranslateLanguageIcon';
import { LanguagePopover, type LanguageAnchor } from '../../../features/language/LanguagePopover';
import type { AppStackParamList } from '../../../navigation/types';

export function HomeSearchActions() {
  useLanguageRender();
  const glass = useCampaignTintStore(state => state.skin?.glass);
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const [anchor, setAnchor] = useState<LanguageAnchor | null>(null);
  const selectedLanguage = useLanguageStore(state=>state.locale);
  const languageButton = useRef<View>(null);
  const { width } = useWindowDimensions();
  function openLanguages(event: GestureResponderEvent) {
    const native = event?.nativeEvent;
    setAnchor({ x: native?.pageX != null ? native.pageX - (native.locationX ?? 22) : width - 108,
      y: native?.pageY != null ? native.pageY - (native.locationY ?? 22) : 150, width: 44, height: 44 });
    languageButton.current?.measureInWindow((x, y, buttonWidth, height) => {
      if (buttonWidth > 0 && height > 0) setAnchor(current => current ? { x, y, width: buttonWidth, height } : null);
    });
  }
  return <>
    <View className="h-[52px] flex-row items-center rounded-[17px] border border-[#E3E7ED] bg-white px-0.5"
      style={glass ? { backgroundColor: glass, borderRadius: 26, borderColor: 'rgba(0,0,0,0.08)' } : undefined}>
      <View ref={languageButton} collapsable={false}>
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.b8352b44a588721c", undefined, "App language")} accessibilityState={{ expanded: anchor !== null }} onPress={openLanguages}
        className="h-11 w-11 items-center justify-center active:opacity-60">
        <TranslateLanguageIcon size={24} />
      </Pressable>
      </View>
      <View className="h-5 w-px bg-black/10" />
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.edc279c643e5b7bb", undefined, "Wishlist")} onPress={() => navigation.navigate('Wishlist')}
        className="h-11 w-11 items-center justify-center active:opacity-60">
        <AppIcon icon={HeartIcon} size={24} color="#101C10" strokeWidth={1.8} />
      </Pressable>
    </View>
    {anchor && <LanguagePopover anchor={anchor} selected={selectedLanguage}
      onSelect={language => { useLanguageStore.getState().select(language,useAuthStore.getState().customerId); setAnchor(null); }} onClose={() => setAnchor(null)} />}
  </>;
}
