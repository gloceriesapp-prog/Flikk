import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { translateUI, useLanguageRender } from "../../features/language/translate";
import { PAGE_TITLE_CLASS_NAME } from '../../theme/typography';
import { HeaderEtaPill } from '../../components/EtaPill';
// Full category grid, grouped by section. Reached from BottomNavBar's own
// "Categories" tab (src/components/BottomNavBar/BottomNavBar.tsx) — it's a
// bottom-nav destination, not a pushed detail screen, so no back arrow.
//
// Plain left-aligned title + search icon — per an explicit ask to drop
// the premium gradient/location-row header this screen briefly had
// (CategoriesHeader.tsx, deleted) in favor of a simple section title,
// same shape as before that header existed. Not sticky — a bare title
// bar doesn't need to stay pinned while the grid scrolls under it.
// BottomNavBar's own direction-based hide/show (navHidden) is unrelated
// to the header and stays, same logic every bottom-tab screen uses.

import { Search01Icon } from '@hugeicons/core-free-icons';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { moveNavBar } from '../home/category-page/useHomeBrowseScroll';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppIcon } from '../../components/AppIcon';
import { BottomNavBar } from '../../components/BottomNavBar/BottomNavBar';
import { CategorySections } from '../../components/CategorySections/CategorySections';
import { BrandFooter } from '../../components/BrandFooter';
import { RequestProductFooter } from '../store-list/components/RequestProductFooter';
import { PopularBrands } from './components/PopularBrands';
import { colors } from '../../theme/tokens';
import type { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'Categories'>;

export function CategoriesScreen({ navigation }: Props) {
  useLanguageRender();
  const prevScrollY = useSharedValue(0);
  const navTarget = useSharedValue(0);
  const navHidden = useSharedValue(0);
  const SCROLL_HIDE_THRESHOLD = 6;

  const scrollHandler = useAnimatedScrollHandler((event) => {
    const y = event.contentOffset.y;
    const delta = y - prevScrollY.value;
    if (y < 40 || delta < -SCROLL_HIDE_THRESHOLD) moveNavBar(navHidden, navTarget, 0);
    else if (delta > SCROLL_HIDE_THRESHOLD) moveNavBar(navHidden, navTarget, 1);
    prevScrollY.value = y;
  });

  return (
    <View className="flex-1 bg-white pt-safe">
      {/* Plain white background again — no gradient header to keep icons
          legible against, same reasoning CategoriesHeader's own removal
          reverses. */}
      <StatusBar style="dark" />

      <View className="flex-row items-center justify-between px-5 pb-2 pt-2">
        <View className="flex-row items-center gap-2">
          <Text accessibilityRole="header" className={`${PAGE_TITLE_CLASS_NAME} text-ink/90`}>{translateUI("ui.b8b1d894c6837252", undefined, "Categories")}</Text>
          <HeaderEtaPill />
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI("ui.49c266baaaa70981", undefined, "Search")} onPress={() => navigation.navigate('Search')} hitSlop={10} className="h-9 w-9 items-center justify-center">
          <AppIcon icon={Search01Icon} size={22} color={colors.ink} />
        </Pressable>
      </View>

      <Animated.ScrollView className="flex-1" contentContainerClassName="pb-28" onScroll={scrollHandler} scrollEventThrottle={16}>
        <PopularBrands previewLimit={5} titleSpacing={20} onSelect={brand => navigation.navigate('BrandProducts', { brand })} onSeeAll={() => navigation.navigate('AllBrands')} />
        <CategorySections />
        <RequestProductFooter withStore={false} />
        <BrandFooter />
      </Animated.ScrollView>

      <BottomNavBar hidden={navHidden} />
    </View>
  );
}
