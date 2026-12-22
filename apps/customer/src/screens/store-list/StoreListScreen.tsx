// Reached from BottomNavBar's "Store" tab. Header (shared AppTopHeader) is the
// same shell as Home's own header — location row + search bar on a
// pale green background — not the old photo banner with its own back
// arrow; BottomNavBar is rendered here now (same as Home) since this
// header no longer carries the only way back. Body: AllStoresSection (the
// full vertical list), directly below StoreFilterBar — the
// FeaturedStoreBanner hero-promo card that used to sit above it is gone
// per an explicit ask (LocalShopCard.tsx on Home still uses the same
// useFeaturedStore.ts hook this banner used to, so that hook stays — only
// the banner component/its render here were removed).

import { useContext, useMemo, useState } from 'react';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { moveNavBar } from '../home/category-page/useHomeBrowseScroll';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import { ImageRequestPriorityBoundary } from '../../components/media/ImageRequestPriority';
import { BottomNavBar } from '../../components/BottomNavBar/BottomNavBar';
import { PopularBrands } from '../../components/PopularBrands/PopularBrands';
import { AllStoresSection } from './all-stores/AllStoresSection';
import { useAllStores } from './all-stores/useAllStores';
import { StoreFilterBar } from './components/StoreFilterBar';
import { StoreFilterSheet, type MinRating, type StoreSort } from './components/StoreFilterSheet';
import { usePublishHeaderScroll } from '../home/top-header/topHeaderScroll';
import { HomeHeaderHeightContext, homeHeaderTranslation } from '../home/top-header/homeHeaderLayout';
import { HomeSearchSheet } from '../home/top-header/HomeSearchSheet';
import { useHeaderTint,useHeaderIsLight } from '../home/header-theme/homeHeaderTheme';
import { StorePromoBanner } from './components/StorePromoBanner';
import { RequestProductFooter } from './components/RequestProductFooter';
import { NearestToYouSection } from './nearest/NearestToYouSection';
import { PopularThisWeekSection } from './popular/PopularThisWeekSection';
import { useLikedStoresStore } from '../../store/useLikedStoresStore';
import type { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'Store'>;

export function StoreListScreen({ navigation }: Props) {
  const isFocused = useIsFocused();
  const { data: allStores = [], isError, isRefetching, refetch } = useAllStores();

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sort, setSort] = useState<StoreSort>('relevance');
  const [minRating, setMinRating] = useState<MinRating>(0);
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [likedOnly, setLikedOnly] = useState(false);
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const likedStoreIds = useLikedStoresStore((state) => state.ids);

  // Real, deduped categories from the actual store rows — not a fixed
  // fabricated list that could drift from what's really on file.
  const categories = useMemo(
    () => [...new Set(allStores.map((store) => store.category))].sort(),
    [allStores],
  );
  const filteredStores = useMemo(() => {
    let result =
      selectedCategory === 'All'
        ? allStores
        : allStores.filter((store) => store.category === selectedCategory);
    if (openNowOnly) result = result.filter((store) => store.isOpen);
    if (likedOnly) result = result.filter((store) => likedStoreIds.includes(store.id));
    if (minRating > 0) result = result.filter((store) => (store.rating ?? 0) >= minRating);

    // Stores missing the sorted-on field (rating/avgPrepMinutes not yet
    // set by the founder for that store) sort to the end rather than
    // being treated as 0/fastest — same "don't fake a number" convention
    // useAllStores.ts's own header note already documents for these
    // nullable columns.
    if (sort === 'rating') {
      result = [...result].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
    } else if (sort === 'fastest') {
      result = [...result].sort(
        (a, b) => (a.avgPrepMinutes ?? Infinity) - (b.avgPrepMinutes ?? Infinity),
      );
    }
    return result;
  }, [allStores, selectedCategory, openNowOnly, likedOnly, likedStoreIds, minRating, sort]);

  // Same direction-based hide/show BottomNavBar logic as HomeScreen.tsx's
  // own scrollHandler — a plain "scrolled past N px" hide would fire the
  // instant this screen's own promo banner/filter row/Nearest-to-you rows
  // scroll by; direction-based (scrolling down hides, scrolling up shows,
  // always visible near the very top) is what actually reads as
  // intentional here too, not just on Home.
  const scrollY = useSharedValue(0);
  usePublishHeaderScroll(scrollY);
  const headerHeight = useContext(HomeHeaderHeightContext);
  const [searchHeight, setSearchHeight] = useState(0);
  const headerTint = useHeaderTint('bottom');
  const lightHeader=useHeaderIsLight();
  const searchPosition = useAnimatedStyle(() => ({
    backgroundColor: headerTint.value,
    transform: [{ translateY: headerHeight + homeHeaderTranslation(scrollY.value, headerHeight) }],
  }));
  const prevScrollY = useSharedValue(0);
  const navTarget = useSharedValue(0);
  const navHidden = useSharedValue(0);
  const SCROLL_HIDE_THRESHOLD = 6;

  const scrollHandler = useAnimatedScrollHandler((event) => {
    const y = event.contentOffset.y;
    scrollY.set(y);

    const delta = y - prevScrollY.value;
    if (y < 40 || delta < -SCROLL_HIDE_THRESHOLD) moveNavBar(navHidden, navTarget, 0);
    else if (delta > SCROLL_HIDE_THRESHOLD) moveNavBar(navHidden, navTarget, 1);
    prevScrollY.value = y;
  });

  return (
    <View className="flex-1 bg-white">
      <StatusBar style={lightHeader?"dark":"light"} />

      {/* Delivery scrolls away with the shared header; the same curved search
          sheet stays below the status bar. Store has no quick-category row. */}
      <Animated.View testID="store-sticky-search" collapsable={false}
        style={[{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }, searchPosition]}
        onLayout={event => {
          const height = Math.ceil(event.nativeEvent.layout.height);
          if (height > 0) setSearchHeight(previous => previous === height ? previous : height);
        }}>
        <HomeSearchSheet scrollY={scrollY} />
      </Animated.View>

      {/* The whole screen below the header is now one FlashList (M3): promo +
          filter + Nearest + Popular ride along as its header, BrandFooter as
          its footer, and only the store cards virtualize. */}
      <ImageRequestPriorityBoundary priority={isFocused ? 'normal' : 'low'}>
      <AllStoresSection
        stores={filteredStores}
        onScroll={scrollHandler}
        isError={isError}
        isRefetching={isRefetching}
        onRefresh={() => void refetch()}
        footer={<RequestProductFooter />}
        header={
          <>
            <View style={{ height: headerHeight + searchHeight }} />
            <StorePromoBanner />
            <StoreFilterBar
              sort={sort}
              minRating={minRating}
              selectedCategory={selectedCategory}
              openNowOnly={openNowOnly}
              likedOnly={likedOnly}
              onOpenFilterSheet={() => setIsFilterSheetOpen(true)}
              onToggleOpenNow={() => setOpenNowOnly((prev) => !prev)}
              onToggleLikedOnly={() => setLikedOnly((prev) => !prev)}
            />
            <PopularBrands previewLimit={5} alwaysShowSeeAll
              onSelect={brand => navigation.navigate('BrandProducts', { brand })}
              onSeeAll={() => navigation.navigate('AllBrands')} />
            <NearestToYouSection />
            <PopularThisWeekSection />
          </>
        }
      />
      </ImageRequestPriorityBoundary>

      <BottomNavBar hidden={navHidden} />

      <StoreFilterSheet
        visible={isFilterSheetOpen}
        sort={sort}
        minRating={minRating}
        categories={categories}
        selectedCategory={selectedCategory}
        onChangeSort={setSort}
        onChangeMinRating={setMinRating}
        onChangeCategory={setSelectedCategory}
        onClose={() => setIsFilterSheetOpen(false)}
      />
    </View>
  );
}
