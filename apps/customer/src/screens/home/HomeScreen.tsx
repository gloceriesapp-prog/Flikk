// PRD screen C3 (Home). The header (ETA, location, search) is real UI. The
// body is the 'all' discovery view: nearby stores + essentials + deals promo
// + coastal picks + Today's Steal Deals + quick categories (sections/). The
// header's category row (HomeCategoryTabs) swaps the body to that category
// in place; the quick-categories grid still opens the HomeCategory page.

import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { Pressable, Text, View } from 'react-native';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import Animated, { FadeIn, useAnimatedStyle } from 'react-native-reanimated';
import { HomeSearchSheet } from './top-header/HomeSearchSheet';
import { ImageRequestPriorityBoundary } from '../../components/media/ImageRequestPriority';
import { HomeBrowseFeed } from './browse/HomeBrowseFeed';
import { HomeLoader } from './loading/HomeLoader';
import { useHomeReady } from './loading/useHomeReady';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HomeCategoryTabs } from './components/HomeCategoryTabs';
import { ALL_TAB, SWEETS_TAB } from './data/categoryTabs';
import { usePublishHeaderScroll } from './top-header/topHeaderScroll';
import { UnavailableZoneScreen } from './unavailable-zone/UnavailableZoneScreen';
import { useHomeBrowseScroll } from './category-page/useHomeBrowseScroll';
import { useHomeTabs } from './data/useHomeTabs';
import { useNearestStore } from './useNearestStore';
import { useWarmHomeBrowse } from './loading/useWarmHomeBrowse';
import { isUdupiTab, useHomeModeStore } from './mode-switch/useHomeModeStore';
import { headerColorFor, useHeaderTint, useHomeHeaderThemeStore } from './header-theme/homeHeaderTheme';
import { UdupiModeTip } from '../../features/onboarding-tips/UdupiModeTip';
import type { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'Home'>;

export function HomeScreen({ navigation }: Props) {
  const isFocused = useIsFocused();
  const { data: realTabs = [] } = useHomeTabs();
  const [activeTabId, setActiveTabId] = useState(ALL_TAB.id);
  const udupi = useHomeModeStore((state) => state.mode === 'udupi');
  // A tab admin removes falls back to All.
  const activeTab = realTabs.find(tab => tab.id === activeTabId ||
    (activeTabId === SWEETS_TAB.id && [tab.name, tab.label].some(name => /^sweets$/i.test(name?.trim() ?? ''))));
  const sweets = activeTabId === SWEETS_TAB.id && !activeTab;
  // The switch and header react immediately. Expensive shelves render at
  // interruptible priority; a rapid second tap abandons obsolete content work.
  const requestedContent = useMemo(() => ({ activeTab, sweets, udupi }), [activeTab, sweets, udupi]);
  const content = useDeferredValue(requestedContent);
  const openingCategory = useRef(false);
  useFocusEffect(useCallback(() => { openingCategory.current = false; }, []));
  const openCategory = useCallback((tabId: string) => {
    // Ignore repeat taps while the native stack is opening a page. Home
    // stays mounted underneath, preserving its scroll position on Back.
    if (openingCategory.current || !realTabs.some((tab) => tab.id === tabId)) return;
    openingCategory.current = true;
    navigation.push('HomeCategory', { tabId });
  }, [navigation, realTabs]);
  // Same check AllTabSections.tsx uses to swap in UnavailableZoneSection —
  // read again here (same React Query cache key, so this is a cache hit,
  // not a second network request) rather than lifted/prop-drilled, since
  // BottomNavBar is a sibling of that content, not a descendant of it.
  const { isServiceable, serviceability, storeId, refetch: retryCoverage } = useNearestStore();

  useWarmHomeBrowse(isFocused && isServiceable && !udupi && activeTabId === ALL_TAB.id);
  const homeReady = useHomeReady(isServiceable && !!storeId);

  const { scrollY, scrollHandler } = useHomeBrowseScroll();
  // Header colour follows what is shown (homeHeaderTheme.headerColorFor).
  const headerColor = headerColorFor({ udupi, preorder: false, tabName: sweets ? 'Sweets' : activeTab?.name });
  const setHeaderColor = useHomeHeaderThemeStore((state) => state.setColor);
  useLayoutEffect(() => { setHeaderColor(headerColor); }, [headerColor, setHeaderColor]);
  // Reset only on unmount, never through a temporary All colour on each switch.
  useEffect(() => () => setHeaderColor(null), [setHeaderColor]);
  const resetScroll = useCallback(() => scrollY.set(0), [scrollY]);
  const selectCategory = useCallback((id: string) => {
    if (id === activeTabId) return;
    const selected = realTabs.find(tab => tab.id === id);
    setHeaderColor(headerColorFor({ udupi, preorder: false, tabName: id === SWEETS_TAB.id ? 'Sweets' : selected?.name }));
    setActiveTabId(id);
  }, [activeTabId, realTabs, setHeaderColor, udupi]);
  // The shared top header (HomeNavigationShell) folds with this scroll.
  usePublishHeaderScroll(scrollY);

  const tint = useHeaderTint();
  const stickyBackground = useAnimatedStyle(() => ({ backgroundColor: tint.value }));

  const categoryHeader = useMemo(() => (
    <Animated.View testID="home-sticky-search-categories" style={stickyBackground}>
      <HomeSearchSheet scrollY={scrollY} />
      {!udupi && <HomeCategoryTabs activeId={sweets ? SWEETS_TAB.id : activeTab?.id ?? ALL_TAB.id} onSelect={selectCategory} scrollY={scrollY} />}
    </Animated.View>
  ), [udupi, sweets, activeTab?.id, selectCategory, scrollY, stickyBackground]);

  // No real store in range at all — the whole browsing UI below (header,
  // every section) assumes one exists. Full-screen swap instead of a
  // section-level swap (see UnavailableZoneScreen.tsx's own note).
  if (serviceability === 'error' && !storeId) {
    return <View className="flex-1 items-center justify-center gap-4 bg-white px-6">
      <Text className="text-center text-lg font-bold text-ink">Couldn’t check nearby shops</Text>
      <Pressable accessibilityRole="button" onPress={() => void retryCoverage()} className="rounded-xl bg-primary px-6 py-3"><Text className="font-bold text-white">Retry</Text></Pressable>
    </View>;
  }
  if (serviceability === 'checking' && !storeId) return <HomeLoader />;
  if (!isServiceable) {
    return <UnavailableZoneScreen />;
  }
  // Only coverage gates Home; each feed owns its initial skeleton.
  if (!homeReady) return <HomeLoader />;

  return (
    // BottomNavBar lives in HomeNavigationShell, outside the screen surface,
    // so it stays in place while Home/category pages transition underneath.
    <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      {/* The header stays blue while scrolling, so icons stay white. */}
      {isFocused && <StatusBar style="light" />}
      <ImageRequestPriorityBoundary priority={isFocused ? 'normal' : 'low'}>
      <HomeBrowseFeed
        onSelectCategory={openCategory}
        onScroll={scrollHandler}
        onResetScroll={resetScroll}
        activeTab={content.activeTab}
        sweets={content.sweets}
        udupi={content.udupi}
        udupiTab={realTabs.find(isUdupiTab)}
        header={categoryHeader}
      />
      </ImageRequestPriorityBoundary>
      {/* First open only: points out the Udupi switch at the top. */}
      <UdupiModeTip ready={isFocused} />
    </Animated.View>
  );
}
