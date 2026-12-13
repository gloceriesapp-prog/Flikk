import { LocalizedText as Text } from "../../../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../../../features/language/translate";
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';
import { Apple01Icon, CarrotIcon } from '@hugeicons/core-free-icons';
import { AppIcon } from '../../../../components/AppIcon';
import { AppImage } from '../../../../components/AppImage';
import { actionColors } from '../../../../theme/tokens';
import { FRESH_CHOICES, freshTabTitle, type FreshTabImages, type FreshTabs } from '../../content/contracts';
import type { FreshProduceMode } from '../freshProduceSections';


// Three choices side by side (Vegetables, Fruits, Village Fresh). Each
// outline is 200 units wide on one full-width 600-unit canvas, all meeting
// at the same baseline; inactive tabs close along the bottom.
const TAB_CURVE = 'M0 95C4 95 6 93 7 89C8 86 8 81 9 76L14 27Q18 6 39 6H161Q182 6 186 27L191 76C192 81 192 86 193 89C194 93 196 95 200 95';

// Brand blue for the selected choice: outline, icon and title; the tab fill
// stays white. The selected tab's outline joins the shared blue baseline.
const BLUE = actionColors.fill;
const BLUE_SOFT = actionColors.soft;

function GrowerIcon({ color = '#616871' }: { color?: string }) {
  useLanguageRender();
  return <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" accessible={false}>
    <Path d="M12 21V11M12 14C6 14 3 11 3 5c6 0 9 3 9 9ZM12 11c0-5 3-8 9-8 0 6-3 9-9 9" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

// Admin's 3D icon: on a gray tile, or alone and grown when its choice is open.
function ChoiceArtwork({ uri, active }: { uri: string; active: boolean }) {
  const scale = useSharedValue(active ? 1.18 : 1);
  useEffect(() => { scale.value = withSpring(active ? 1.18 : 1, { damping: 14, stiffness: 220 }); }, [active, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: active ? 'transparent' : '#F4F5F2' }}>
    <Animated.View style={style}>
      <AppImage source={{ uri }} style={{ width: 46, height: 46 }} contentFit="contain" accessible={false} />
    </Animated.View>
  </View>;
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
  return <View className="items-center px-5 pb-4" accessible accessibilityRole="header"
    accessibilityLabel={translateUI("ui.3fe5bf7be705156d", undefined, "Fresh Every Morning. Picked today for your kitchen")}>
    <View className="flex-row items-center gap-2">
      <Sprig />
      <Text className="text-[23px] font-bold tracking-tight" style={{ color: '#1E4D33', lineHeight: 28 }}>{translateUI("ui.defbd51a048f79e3", undefined, "Fresh Every Morning")}</Text>
      <Sprig flip />
    </View>
    <Text className="mt-1 text-[14px] font-semibold" style={{ color: '#3E6E4E' }}>{translateUI("ui.31e10f851c941589", undefined, "Picked today for your kitchen")}</Text>
  </View>;
}

export function FreshProduceTabs({ value, onChange, titles, images }: { value: FreshProduceMode; onChange: (mode: FreshProduceMode) => void; titles?: FreshTabs; images?: FreshTabImages }) {
  useLanguageRender();
  const options = FRESH_CHOICES.map(id => {
    const title = freshTabTitle(titles, id);
    return { id, title, image: images?.[id] };
  });
  // Taller row when any 3D icon is set, so the bigger tile clears the outline.
  const rowHeight = options.some(option => option.image) ? 112 : 96;
  return <View className="w-full bg-white pt-8">
    <FreshHeading />
    <View className="relative w-full flex-row" style={{ height: rowHeight }}>
      <Svg width="100%" height={rowHeight} viewBox="0 0 600 96" preserveAspectRatio="none" accessible={false} pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0 }}>
        {options.map((option, index) => {
          const active = value === option.id;
          return <G key={option.id} transform={`translate(${index * 200}, 0)`}>
            <Path d={`${TAB_CURVE}L200 96H0Z`} fill="#FFFFFF" />
            <Path d={TAB_CURVE} fill="none" stroke={active ? BLUE : '#DCE3DA'} strokeWidth={active ? 1.5 : 1} vectorEffect="non-scaling-stroke" />
            {!active && <Path d="M200 95H0" fill="none" stroke={BLUE} strokeWidth={1} vectorEffect="non-scaling-stroke" />}
          </G>;
        })}
      </Svg>
      {options.map(option => {
        const active = value === option.id;
        return <Pressable key={option.id} accessibilityRole="tab" accessibilityLabel={option.title}
          accessibilityState={{ selected: active }} onPress={() => onChange(option.id)} className="min-w-0 flex-1 justify-center pt-2" style={{ height: rowHeight }}>
          {/* Icon centred on top, title centred underneath. Admin artwork (a 3D
              icon) sits on a plain gray tile; without it, the line icon. */}
          <View className="w-full items-center justify-center gap-1.5 px-2">
            {option.image ? <ChoiceArtwork uri={option.image} active={active} />
              : <View className="h-10 w-10 items-center justify-center rounded-xl" style={{ backgroundColor: active ? BLUE_SOFT : '#F4F5F2' }}>
              {option.id === 'village' ? <GrowerIcon color={active ? BLUE : '#616871'} />
                : <AppIcon icon={option.id === 'fruits' ? Apple01Icon : CarrotIcon} size={24} color={active ? BLUE : '#616871'} />}
            </View>}
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} className="text-center text-[13px] font-semibold leading-[17px]"
              style={{ color: active ? BLUE : '#454B54' }}>{option.title}</Text>
          </View>
        </Pressable>;
      })}
    </View>
    <View className="h-2 w-full bg-white" />
  </View>;
}
