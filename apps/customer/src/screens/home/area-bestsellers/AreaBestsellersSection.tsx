import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
import { AppImage } from '../../../components/AppImage';
import { useCategoryWindows, useDeliveryEstimateMinutes } from '../../../api/deliverySettings';
import { productAvailability } from '../../../utils/productAvailability';
import { SectionTitle } from '../components/SectionTitle';
import { burstPath } from '../components/CategoryTabDecor';
import { HorizontalProductRail } from '../products/HorizontalProductRail';
import { ProductCard } from '../products/ProductCard';
import { horizontalProductCardWidth } from '../products/horizontalProductLayout';
import type { Product } from '../products/types';
import { useAreaBestsellers } from './useAreaBestsellers';

// "Bestsellers in your area": admin's category tabs over one horizontal row
// of up to 7 products (no "See all"). The picked tab sits on a maroon cloud
// badge with its picture popping out; others rest on soft grey tiles. A
// maroon bar slides along a hairline under the picked tab.
const BRAND = '#8E1B2E';
const BRAND_LIGHT = '#C2304D';
export const AREA_TAB_WIDTH = 92;
const ART_HEIGHT = 64;
const TILE = { width: 76, height: 50 };
const PICTURE = 46;
const SLIDE = { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System };

function Badge() {
  const w = AREA_TAB_WIDTH - 4;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 2 }}>
      <Svg width={w} height={ART_HEIGHT}>
        <Defs>
          <LinearGradient id="areaBadge" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={BRAND_LIGHT} />
            <Stop offset="1" stopColor={BRAND} />
          </LinearGradient>
        </Defs>
        <Path d={burstPath(w, ART_HEIGHT)} fill="url(#areaBadge)" />
      </Svg>
    </View>
  );
}

function AreaTabButton({ name, imageUrl, selected, onPress }: { name: string; imageUrl: string | null; selected: boolean; onPress: () => void }) {
  useLanguageRender();
  const label = translateCopy(name);
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={label} onPress={onPress}
      style={{ width: AREA_TAB_WIDTH, alignItems: 'center', paddingBottom: 10 }}>
      <View style={{ width: AREA_TAB_WIDTH, height: ART_HEIGHT, alignItems: 'center', justifyContent: 'flex-end' }}>
        {selected ? <Badge /> : <View pointerEvents="none" style={{ position: 'absolute', bottom: 2, width: TILE.width, height: TILE.height, borderRadius: 14, backgroundColor: '#F2F3F5' }} />}
        {/* Same transform shape always (NativeWind breaks when it switches to undefined). */}
        <View style={{ width: PICTURE, height: PICTURE, marginBottom: 4, transform: [{ translateY: selected ? -6 : 0 }, { scale: selected ? 1.12 : 1 }] }}>
          {imageUrl ? <AppImage source={{ uri: imageUrl }} style={{ width: PICTURE, height: PICTURE }} resizeMode="contain" transition={0} accessible={false} /> : null}
        </View>
      </View>
      <Text numberOfLines={2} className="mt-1.5 text-center text-[12.5px] leading-[15px] text-ink"
        style={{ fontWeight: selected ? '800' : '500', opacity: selected ? 1 : 0.8, width: AREA_TAB_WIDTH - 6 }}>{label}</Text>
    </Pressable>
  );
}

export function AreaBestsellersSection() {
  useLanguageRender();
  const { data } = useAreaBestsellers();
  const { width } = useWindowDimensions();
  const cardWidth = horizontalProductCardWidth(width);
  const estimatedMinutes = useDeliveryEstimateMinutes();
  const categoryWindows = useCategoryWindows();
  const tabs = data?.tabs ?? [];
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeIndex = Math.max(0, tabs.findIndex((tab) => tab.id === activeId));
  const active = tabs[activeIndex];
  const barX = useSharedValue(activeIndex * AREA_TAB_WIDTH);
  useEffect(() => { barX.value = withTiming(activeIndex * AREA_TAB_WIDTH, SLIDE); }, [activeIndex, barX]);
  const barStyle = useAnimatedStyle(() => ({ transform: [{ translateX: barX.value }] }));
  const renderProduct = useCallback((product: Product) => {
    const availability = productAvailability(product);
    return <ProductCard product={product} widthClassName="w-full" estimatedMinutes={estimatedMinutes} categoryWindows={categoryWindows}
      isAvailable={availability.isAvailable} availabilityLabel={availability.label} />;
  }, [estimatedMinutes, categoryWindows]);

  if (!data || !active) return null;
  return (
    <View testID="area-bestsellers" className="mb-10 bg-white pt-8">
      <SectionTitle>{translateCopy(data.title)}</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12 }} accessibilityRole="tablist">
        <View>
          <View className="flex-row">
            {tabs.map((tab) => (
              <AreaTabButton key={tab.id} name={tab.name} imageUrl={tab.imageUrl} selected={tab.id === active.id} onPress={() => setActiveId(tab.id)} />
            ))}
          </View>
          {/* Hairline track with the sliding maroon bar on it. */}
          <View style={{ height: 4, justifyContent: 'center' }}>
            <View style={{ height: 1, backgroundColor: '#E7E8EC' }} />
            <Animated.View testID="area-tab-bar" style={[{ position: 'absolute', left: 8, width: AREA_TAB_WIDTH - 16, height: 4, borderRadius: 2, backgroundColor: BRAND }, barStyle]} />
          </View>
        </View>
      </ScrollView>
      <View className="pt-4">
        <HorizontalProductRail key={active.id} products={active.products} cardWidth={cardWidth} renderProduct={renderProduct} />
      </View>
    </View>
  );
}
