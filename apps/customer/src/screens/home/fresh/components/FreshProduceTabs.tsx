import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Apple01Icon, CarrotIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../components/AppIcon';
import { AppImage } from '../../../../components/AppImage';
import { APP_FONT } from '../../../../theme/fonts';
import { ANDROID_SECTION_HEADING, ANDROID_SECTION_SUBHEADING } from '../../../../theme/typography';
import { FRESH_CHOICES, freshTabTitle, type FreshTabImages, type FreshTabs } from '../../content/contracts';
import type { FreshProduceMode } from '../freshProduceSections';


// Three compact cards side by side (Vegetables, Fruits, Village Fresh). Each
// has its own colour: pale until chosen, then filled with it.
const LOOKS: Record<FreshProduceMode, { pale: [string, string]; full: [string, string]; ink: string }> = {
  everyday: { pale: ['#F2FAEC', '#DDF0CF'], full: ['#48A85A', '#1F6B38'], ink: '#1F5C31' },
  fruits: { pale: ['#FFF6EA', '#FFE6C4'], full: ['#FF9F43', '#E2660F'], ink: '#8A4308' },
  village: { pale: ['#FBF3EC', '#F1DFCE'], full: ['#B9825A', '#7A4A2A'], ink: '#6B3F22' },
};

function GrowerIcon({ color = '#616871' }: { color?: string }) {
  useLanguageRender();
  return <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" accessible={false}>
    <Path d="M12 21V11M12 14C6 14 3 11 3 5c6 0 9 3 9 9ZM12 11c0-5 3-8 9-8 0 6-3 9-9 9" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

// Small lime sprig either side of the heading (mirrored on the right).
function Sprig({ flip = false }: { flip?: boolean }) {
  useLanguageRender();
  return <Svg width={22} height={14} viewBox="0 0 22 14" accessible={false} style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
    <Path d="M1 9C6 9 10 7 14 4" stroke="#A8D93A" strokeWidth={2.4} strokeLinecap="round" fill="none" />
    <Path d="M14 4C15.5 1.6 18.4 0.8 21 1.5C20.4 4.2 18 6 15.2 5.6Z" fill="#A8D93A" />
    <Path d="M9 7.2C9.8 9.6 12.3 11.2 15 11C14.4 8.6 12 7 9 7.2Z" fill="#C6E77A" />
  </Svg>;
}

// Heading above the three choices.
export function FreshHeading() {
  useLanguageRender();
  return <View className="items-center px-5 pb-3" accessible accessibilityRole="header"
    accessibilityLabel={translateUI("ui.3fe5bf7be705156d", undefined, "Fresh Every Morning. Picked today for your kitchen")}>
    <View className="w-full flex-row items-center justify-center gap-2">
      <Sprig />
      <Text className="text-[23px] font-bold tracking-tight" style={[{ color: '#1E4D33', lineHeight: 28, flexShrink: 1, textAlign: 'center' }, ANDROID_SECTION_HEADING]}>{translateUI("ui.defbd51a048f79e3", undefined, "Fresh Every Morning")}</Text>
      <Sprig flip />
    </View>
    <Text className="mt-1 text-[14px] font-semibold" style={[{ color: '#3E6E4E', textAlign: 'center' }, ANDROID_SECTION_SUBHEADING]}>{translateUI("ui.31e10f851c941589", undefined, "Picked today for your kitchen")}</Text>
  </View>;
}

export function FreshProduceTabs({ value, onChange, titles, images }: { value: FreshProduceMode; onChange: (mode: FreshProduceMode) => void; titles?: FreshTabs; images?: FreshTabImages }) {
  useLanguageRender();
  return <View className="w-full bg-white pt-6">
    <FreshHeading />
    <View className="w-full flex-row items-stretch gap-2.5 px-3">
      {FRESH_CHOICES.map(id => {
        const title = freshTabTitle(titles, id);
        const image = images?.[id];
        const look = LOOKS[id];
        const active = value === id;
        const tint = active ? '#FFFFFF' : look.ink;
        return <Pressable key={id} accessibilityRole="tab" accessibilityLabel={title}
          accessibilityState={{ selected: active }} onPress={() => onChange(id)} className="min-w-0 flex-1 active:opacity-80">
          <LinearGradient testID={`fresh-choice-card-${id}`} colors={active ? look.full : look.pale} style={{ flex: 1, borderRadius: 16, alignItems: 'center', paddingTop: 6, paddingBottom: 8, paddingHorizontal: 4 }}>
            <View className="h-12 w-full items-center justify-center">
              {image ? <AppImage source={{ uri: image }} style={{ width: 48, height: 48, borderRadius: 12, transform: [{ scale: active ? 1.08 : 1 }] }} contentFit="contain" accessible={false} />
                : id === 'village' ? <GrowerIcon color={tint} />
                  : <AppIcon icon={id === 'fruits' ? Apple01Icon : CarrotIcon} size={28} color={tint} />}
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} className="mt-1 text-center text-[12.5px] leading-[16px]" style={{ color: tint, fontFamily: APP_FONT.bold }}>{title}</Text>
          </LinearGradient>
          {/* Points at the products below the chosen card. */}
          <View className="h-2 items-center justify-start">
            {active && <View style={{ width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 6, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: look.full[1] }} />}
          </View>
        </Pressable>;
      })}
    </View>
  </View>;
}
