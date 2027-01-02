import { LocalizedText as Text } from "../../features/language/LocalizedText";
import { TimeToFullDisplay } from '@sentry/react-native';
import { translateUI, useLanguageRender } from "../../features/language/translate";
// PRD screen C3 (Home). The header (ETA, location, search) is real UI. The
// body is the 'all' discovery view: nearby stores + essentials + deals promo
// + coastal picks + Today's Steal Deals + quick categories (sections/). The
// header's category row (HomeCategoryTabs) swaps the body to that category
// in place; the quick-categories grid still opens the HomeCategory page.

import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect, useIsFocused, useNavigationState } from '@react-navigation/native';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import Animated, { FadeIn, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { HomeSearchSheet } from './top-header/HomeSearchSheet';
import { ImageRequestPriorityBoundary } from '../../components/media/ImageRequestPriority';
import { HomeBrowseFeed, type HomeListHandle } from './browse/HomeBrowseFeed';
import { BackToTopButton } from './back-to-top/BackToTopButton';
import { useSettledHomeContent } from './browse/useSettledHomeContent';
import { homeBrowseDestination } from './browse/homeBrowseDestination';
import { useQueryClient } from '@tanstack/react-query';
import { useAppConfig } from '../../api/appConfig';
import { ALL_TAB_HEADER_ID, readTabHeaderColours, readTabHeaderSky, readTabHeaderText } from '../../../../../packages/home-content/tabHeaderColors.js';
import { HomeLoader } from './loading/HomeLoader';
import { HomeTabSkeleton } from './loading/HomeTabSkeleton';
import { useHomeStartupCover } from './loading/homeStartupCover';
import { useHomeReady } from './loading/useHomeReady';
import { useHomeNotificationPrompt } from '../../features/notifications/useHomeNotificationPrompt';
import { hasWarmHomeScreen, homeReadinessScope } from './loading/homeReadinessCache';
import { useAuthStore } from '../../store/useAuthStore';
import { useLocationStore } from '../../store/useLocationStore';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuickCategoriesEnabled } from './quick-categories/useQuickCategoriesEnabled';
import { HomeCategoryTabs } from './components/HomeCategoryTabs';
import { ALL_TAB, SWEETS_TAB } from './data/categoryTabs';
import { usePublishHeaderScroll } from './top-header/topHeaderScroll';
import { HomeHeaderHeightContext, homeHeaderTranslation } from './top-header/homeHeaderLayout';
import { UnavailableZoneScreen } from './unavailable-zone/UnavailableZoneScreen';
import { useHomeBrowseScroll } from './category-page/useHomeBrowseScroll';
import { useHomeTabs } from './data/useHomeTabs';
import { useNearestStore } from './useNearestStore';
import { useWarmHomeBrowse } from './loading/useWarmHomeBrowse';
import { isUdupiTab, useHomeModeStore } from './mode-switch/useHomeModeStore';
import { headerColorFor, useHomeHeaderThemeStore, useHeaderIsLight } from './header-theme/homeHeaderTheme';
import { resolveHeaderTheme } from './header-theme/headerThemeResolver';
import { useHeaderColors } from './header-theme/useHeaderColors';
import { CategoryRowGradient } from './header-theme/CategoryRowGradient';
import { useAppTileStore } from './app-tiles/useAppTileStore';
import { HIDDEN_TILES, isTileView } from './app-tiles/appTiles';
import { useVerticalConfig, useVerticals } from './app-tiles/useVerticals';
import { useHomeTopPanel } from './festive-panel/useHomeTopPanel';
import { dealFade, shade } from '../../../../../packages/home-content/dealGrid.js';
import { isLightColour } from '../../../../../packages/home-content/campaignCards.js';
import { SKY_SCENES } from './header-sky/skyScenes';
import { CampaignTint } from './campaign-cards/CampaignTint';
import { useCampaignHeader, useCampaignTintStore } from './campaign-cards/campaignTintStore';
import { useEmeraldNightHeader } from './header-theme/useEmeraldNightHeader';
import { useHeaderDeliveryScope } from './top-header/headerDeliveryScope';
import { locationFlowOwnsHomeTheme } from '../../navigation/home/addressSheetUnderlay';
import type { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'Home'>;

// Past this scroll offset the campaign cards are above the screen.
const CAMPAIGN_OUT_OF_SIGHT = 360;
const setCampaignScrolledAway = (scrolledAway: boolean) => useCampaignTintStore.setState({ scrolledAway });

export function HomeScreen({ navigation, route }: Props) {
  useLanguageRender();
  const isFocused = useIsFocused();
  const ownsHeader = useNavigationState(state => locationFlowOwnsHomeTheme(state.routes, state.index, route.key));
  const { data: realTabs = [], isResolvingTabs } = useHomeTabs();
  const quickCategoriesEnabled = useQuickCategoriesEnabled();
  const [selection, setSelection] = useState({ id: ALL_TAB.id, enabled: quickCategoriesEnabled });
  // Adjust this component's selection before rendering children, rather than
  // painting a disabled category and clearing it in a second effect commit.
  if (selection.enabled !== quickCategoriesEnabled) {
    setSelection({ id: ALL_TAB.id, enabled: quickCategoriesEnabled });
  }
  const activeTabId = quickCategoriesEnabled ? selection.id : ALL_TAB.id;
  // Category feeds replace their list/header instance. Retain horizontal
  // position above that boundary, including a reveal still animating.
  const udupiRequested = useHomeModeStore((state) => state.mode === 'udupi');
  const setMode = useHomeModeStore(state => state.setMode);
  const udupiTab = realTabs.find(isUdupiTab);
  const udupi = udupiRequested && !!udupiTab && quickCategoriesEnabled;
  useLayoutEffect(() => {
    if (udupiRequested && (!quickCategoriesEnabled || (!isResolvingTabs && !udupiTab))) setMode('gloceries');
  }, [udupiRequested, quickCategoriesEnabled, isResolvingTabs, udupiTab, setMode]);
  const selectedCategoryId = udupi ? udupiTab?.id ?? ALL_TAB.id : activeTabId;
  const headerIsLight = useHeaderIsLight();
  const setHomeVideoVisible = useHomeHeaderThemeStore(state => state.setHomeVideoVisible);
  // A tab admin removes falls back to All.
  const activeTab = udupi ? udupiTab : quickCategoriesEnabled ? realTabs.find(tab => tab.id === activeTabId ||
    (activeTabId === SWEETS_TAB.id && [tab.name, tab.label].some(name => /^sweets$/i.test(name?.trim() ?? '')))) : undefined;
  const sweets = !udupi && quickCategoriesEnabled && activeTabId === SWEETS_TAB.id && !activeTab;
  const setMeatHeader = useHeaderDeliveryScope(state => state.setMeat);
  // The quick category and header react immediately. Expensive shelves render at
  // interruptible priority; a rapid second tap abandons obsolete content work.
  // A header tile with its own view (app-tiles/) replaces the tab content below.
  const verticals = useVerticals();
  const tile = useAppTileStore(state => state.selected);
  const activeVertical = useVerticalConfig(tile);
  const tileView = isTileView(tile) ? tile : undefined;
  useLayoutEffect(() => {
    if (!activeVertical.enabled || HIDDEN_TILES.has(activeVertical.id)) {
      const fallback = verticals.find(v => v.enabled && !HIDDEN_TILES.has(v.id))?.id ?? 'glo-now';
      if (fallback !== tile) useAppTileStore.getState().select(fallback);
    }
  }, [activeVertical.enabled, activeVertical.id, tile, verticals]);
  // Admin -> Category header colours.
  const { copy } = useAppConfig();
  const adminColorsFor = useCallback((tabId: string) => readTabHeaderColours(copy, tabId), [copy]);
  const adminColors = useMemo(() => adminColorsFor(activeTab?.id ?? (sweets ? SWEETS_TAB.id : ALL_TAB_HEADER_ID)), [adminColorsFor, activeTab?.id, sweets]);
  // The starry header is only for a Home with nothing under the tabs; a panel
  // there needs the plain header colour it joins.
  const { hasPanel, showCampaigns, campaigns, showGrid, grid } = useHomeTopPanel();
  // Campaign cards and the deal grid colour the All tab only; other tabs keep their own.
  const campaignsOnAll = (showCampaigns || showGrid) && !udupi && !sweets && !activeTab && !tileView && tile === 'glo-now';
  const emeraldNightEligible = useEmeraldNightHeader(!udupi && !sweets && !activeTab && !tileView && tile === 'glo-now', ownsHeader) && !hasPanel;
  const resolvedHeader = useMemo(
    () => resolveHeaderTheme({ tile, tileView, activeVertical, activeTab, sweets, udupi, emeraldNightEligible, ownsHeader, adminColors }),
    [tile, tileView, activeVertical, activeTab, sweets, udupi, emeraldNightEligible, ownsHeader, adminColors],
  );
  useLayoutEffect(() => {
    if (!isFocused) return;
    setMeatHeader(resolvedHeader.isMeatScope);
    setHomeVideoVisible(resolvedHeader.showEmeraldNight);
    return () => setHomeVideoVisible(false);
  }, [isFocused, resolvedHeader.isMeatScope, resolvedHeader.showEmeraldNight, setMeatHeader, setHomeVideoVisible]);
  const requestedContent = useMemo(() => ({ activeTab, sweets, udupi, tileView }), [activeTab, sweets, udupi, tileView]);
  const [firstDestination] = useState(() => homeBrowseDestination(requestedContent));
  const [startupPending, setStartupPending] = useState(true);
  const finishStartup = useCallback(() => setStartupPending(false), []);
  const startupLoading = startupPending && firstDestination === homeBrowseDestination(requestedContent);
  // Once the user leaves the opening feed, subsequent destinations use skeletons.
  if (startupPending && !startupLoading) setStartupPending(false);
  const queryClient = useQueryClient();
  const customerId = useAuthStore((state) => state.customerId);
  const sessionEpoch = useAuthStore((state) => state.sessionEpoch);
  const location = useLocationStore((state) => state.location);
  const requestedDestination = homeBrowseDestination(requestedContent);
  const requestedScope = homeReadinessScope({
    accountId: customerId,
    sessionEpoch,
    latitude: location?.latitude,
    longitude: location?.longitude,
    destination: requestedDestination,
  });
  const warmDestination = hasWarmHomeScreen(requestedScope, queryClient.getQueryCache());
  const deferredContent = useSettledHomeContent(requestedContent, isFocused);
  // Warm/cached destinations swap straight in (1 mount cycle, no skeleton flash).
  // Cold destinations stay deferred so the header and tapped tile commit first.
  const content = warmDestination ? requestedContent : deferredContent;
  const switchingContent = homeBrowseDestination(content) !== requestedDestination;
  const openingCategory = useRef(false);
  useFocusEffect(useCallback(() => { openingCategory.current = false; }, []));
  const openCategory = useCallback((tabId: string) => {
    // Ignore repeat taps while the native stack is opening a page. Home
    // stays mounted underneath, preserving its scroll position on Back.
    const tab = realTabs.find(item => item.id === tabId);
    if (openingCategory.current || !tab) return;
    if (isUdupiTab(tab)) {
      setMode('udupi');
      setSelection({ id: tab.id, enabled: quickCategoriesEnabled });
      return;
    }
    openingCategory.current = true;
    navigation.push('HomeCategory', { tabId });
  }, [navigation, realTabs, setMode, quickCategoriesEnabled]);
  // Same check AllTabSections.tsx uses to swap in UnavailableZoneSection —
  // read again here (same React Query cache key, so this is a cache hit,
  // not a second network request) rather than lifted/prop-drilled, since
  // BottomNavBar is a sibling of that content, not a descendant of it.
  const { isServiceable, serviceability, storeId, refetch: retryCoverage } = useNearestStore();

  const prepareHomeTab = useWarmHomeBrowse(isFocused && isServiceable && !udupi && activeTabId === ALL_TAB.id);
  const homeReady = useHomeReady(serviceability === 'needs-location' || (isServiceable && !!storeId));
  useHomeNotificationPrompt(isFocused && homeReady);

  // Only cover the shell while its browsing configuration/address resolves.
  // Once the header is usable, feed loading stays below it so navigation and
  // category taps remain available while products/photos arrive.
  const setStartupCover = useHomeStartupCover(state => state.setCovered);
  const coverStartup = startupLoading && (!homeReady || isResolvingTabs) && serviceability !== 'error' && (isServiceable || serviceability === 'checking');
  useLayoutEffect(() => { setStartupCover(coverStartup); }, [coverStartup, setStartupCover]);
  useEffect(() => () => setStartupCover(false), [setStartupCover]);

  const { scrollY, navHidden, scrollHandler } = useHomeBrowseScroll();
  const listRef = useRef<HomeListHandle | null>(null);
  const backToTop = useCallback(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }), []);
  // Single resolved header colour drives status strip, top header and search row.
  const headerColor = resolvedHeader.color;
  const setHeaderColor = useHomeHeaderThemeStore((state) => state.setColor);
  // A retained Home screen must not overwrite Store's mode-switch intent.
  // An admin sky on this tab wins over its colours, the cards and the grid.
  const sky = udupi || tileView ? null : readTabHeaderSky(copy, activeTab?.id ?? (sweets ? SWEETS_TAB.id : ALL_TAB_HEADER_ID));
  const scene = sky ? SKY_SCENES[sky] : null;
  const setSky = useHomeHeaderThemeStore((state) => state.setSky);
  useLayoutEffect(() => { if (ownsHeader) setSky(sky); }, [ownsHeader, sky, setSky]);
  useCampaignHeader({
    owns: ownsHeader,
    active: campaignsOnAll && !sky,
    colours: showGrid ? [grid.headerColor] : campaigns.cards.map(card => card.headerColor),
    fade: showGrid ? dealFade(grid) : undefined,
    glass: showGrid ? (isLightColour(grid.headerColor) ? shade(grid.headerColor, 0.45) : '#FFFFFF') : undefined,
    color: scene?.top ?? headerColor,
    stops: scene?.stops ?? resolvedHeader.stops,
    setHeader: setHeaderColor,
  });
  // Sliding campaign cards choose their own contrast; elsewhere Admin does.
  const tabText = sky ? 'black' : (campaignsOnAll && showCampaigns) || udupi ? 'auto' : readTabHeaderText(copy, activeTab?.id ?? (sweets ? SWEETS_TAB.id : ALL_TAB_HEADER_ID));
  const setTabTextMode = useHomeHeaderThemeStore((state) => state.setTabTextMode);
  useLayoutEffect(() => {
    if (!ownsHeader) return undefined;
    setTabTextMode(tabText);
    return () => setTabTextMode('auto');
  }, [ownsHeader, tabText, setTabTextMode]);
  useAnimatedReaction(() => scrollY.value > CAMPAIGN_OUT_OF_SIGHT, (away, previous) => {
    if (away !== previous) runOnJS(setCampaignScrolledAway)(away);
  });
  // Keep the selected tint across routes. Unmounting an older Home instance
  // must not reset the active Store/Home header during a navigation pop.
  const resetScroll = useCallback(() => scrollY.set(0), [scrollY]);
  const prepareCategory = useCallback((id: string) => {
    const tab = realTabs.find(item => item.id === id);
    if (tab?.contentKey) prepareHomeTab(tab.contentKey);
  }, [realTabs, prepareHomeTab]);
  const selectCategory = useCallback((id: string) => {
    if (id === selectedCategoryId) return;
    const selected = realTabs.find(tab => tab.id === id);
    const nextUdupi = !!selected && isUdupiTab(selected);
    setHomeVideoVisible(false);
    setMode(nextUdupi ? 'udupi' : 'gloceries');
    const tabId = id === ALL_TAB.id ? ALL_TAB_HEADER_ID : id;
    const own = nextUdupi ? null : adminColorsFor(tabId);
    const nextSky = nextUdupi ? null : readTabHeaderSky(copy, tabId);
    setHeaderColor(own?.[0] ?? headerColorFor({ udupi: nextUdupi, preorder: false, tabName: id === SWEETS_TAB.id ? 'Sweets' : selected?.name,tabKey:id===SWEETS_TAB.id?'sweets':selected?.contentKey, tabHeaderColor: selected?.festival?.headerColor }), own);
    if (nextSky) setHeaderColor(SKY_SCENES[nextSky].top, SKY_SCENES[nextSky].stops);
    setSelection({ id, enabled: quickCategoriesEnabled });
  }, [selectedCategoryId, realTabs, setHeaderColor, setMode, quickCategoriesEnabled, setHomeVideoVisible, adminColorsFor, copy]);
  // Header tiles and quick tabs stay in step. Picking Meat & Seafood shows the
  // Meat tab and Glo Now returns to All, both in place; picking a quick tab
  // moves the tile to Meat & Seafood (Meat tab) or Glo Now (any other).
  const meatTabId = realTabs.find(tab => tab.contentKey === 'meat')?.id;
  const tileFromTab = useRef(false);
  const tileActions = useRef({ selectCategory, meatTabId });
  useLayoutEffect(() => { tileActions.current = { selectCategory, meatTabId }; });
  useEffect(() => useAppTileStore.subscribe((state, previous) => {
    if (state.selected === previous.selected) return;
    if (tileFromTab.current) { tileFromTab.current = false; return; }
    const { selectCategory: select, meatTabId: meat } = tileActions.current;
    if (state.selected === 'meat' && meat) select(meat);
    else if (state.selected === 'glo-now') select(ALL_TAB.id);
  }), []);
  const selectQuickTab = useCallback((id: string) => {
    // A hidden tile is never selected: the fallback above would undo the tab.
    const next = id === meatTabId && !HIDDEN_TILES.has('meat') ? 'meat' : 'glo-now';
    if (useAppTileStore.getState().selected !== next) {
      tileFromTab.current = true;
      useAppTileStore.getState().select(next);
    }
    selectCategory(id);
  }, [meatTabId, selectCategory]);
  // The shared top header (HomeNavigationShell) folds with this scroll.
  usePublishHeaderScroll(scrollY);

  // Keep a pale tint behind the rounded search corners, including while
  // pinned. The search sheet itself fades to white with the header.

  // Share the exact same bottom colour as HomeScrollingHeader so the
  // status strip, top header, search row and quick tabs never split into two
  // different colours during a tab/tile switch.
  const { bottom: rowColor } = useHeaderColors();
  const stickyBackground = useMemo(() => ({ backgroundColor: rowColor }), [rowColor]);

  // Search and quick categories live outside the per-tab list, so a tab tap
  // swaps only the content below: the row keeps its scroll, images and state
  // instead of remounting with each list. The list reserves their height
  // (spacer) and the row follows the scroll until it pins under the header.
  const topHeaderHeight = useContext(HomeHeaderHeightContext);
  const [categoryHeight, setCategoryHeight] = useState(0);
  // Measured at rest only: once pinned the row folds its icons as you scroll,
  // and following that per frame would re-render the list on every frame.
  // Live height (icons fold while pinned) for what sits under the row.
  const categoryRowHeight = useSharedValue(0);
  const onCategoryLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    categoryRowHeight.set(nextHeight);
    if (scrollY.value <= topHeaderHeight) {
      setCategoryHeight((previous) => (Math.abs(previous - nextHeight) < 0.5 ? previous : nextHeight));
    }
  }, [scrollY, topHeaderHeight, categoryRowHeight]);
  // Back to top sits 8pt under the row, wherever the row is.
  const backToTopPosition = useAnimatedStyle(() => ({
    transform: [{ translateY: topHeaderHeight + homeHeaderTranslation(scrollY.value, topHeaderHeight) + categoryRowHeight.value + 8 }],
  }));
  const categoryFollow = useAnimatedStyle(() => ({ transform: [{ translateY: homeHeaderTranslation(scrollY.value, topHeaderHeight) }] }));
  const categorySpacer = useMemo(() => <View testID="home-category-spacer" pointerEvents="none" style={{ height: categoryHeight }} />, [categoryHeight]);
  const categoryHeader = useMemo(() => (
    <Animated.View testID="home-sticky-search-categories" style={stickyBackground}>
      <CategoryRowGradient />
      <CampaignTint />
      {/* Search visibility comes from the active vertical config (e.g. off on Send). */}
      {activeVertical.categories.showSearch && <HomeSearchSheet scrollY={scrollY} />}
      {/* Quick-category tabs follow the active vertical config (on for Glo Now). */}
      {quickCategoriesEnabled && activeVertical.categories.showQuickTabs && !tileView && <HomeCategoryTabs activeId={udupi ? selectedCategoryId : sweets ? SWEETS_TAB.id : activeTab?.id ?? ALL_TAB.id} onSelect={selectQuickTab} onPrepare={prepareCategory} scrollY={scrollY} />}
    </Animated.View>
  ), [udupi, selectedCategoryId, quickCategoriesEnabled, tileView, activeVertical.categories.showSearch, activeVertical.categories.showQuickTabs, sweets, activeTab?.id, selectQuickTab, prepareCategory, scrollY, stickyBackground]);

  // No real store in range at all — the whole browsing UI below (header,
  // every section) assumes one exists. Full-screen swap instead of a
  // section-level swap (see UnavailableZoneScreen.tsx's own note).
  if (serviceability === 'error' && !storeId) {
    return <View className="flex-1 items-center justify-center gap-4 bg-white px-6">
      <Text className="text-center text-lg font-bold text-ink">{translateUI("ui.78c111ec9947cd04", undefined, "Couldn’t check nearby shops")}</Text>
      <Pressable accessibilityRole="button" onPress={() => void retryCoverage()} className="rounded-xl bg-primary px-6 py-3"><Text className="font-bold text-white">{translateUI("ui.942087cc2d41e013", undefined, "Retry")}</Text></Pressable>
    </View>;
  }
  if (serviceability === 'checking' && !storeId) return startupLoading ? <HomeLoader /> : <HomeTabSkeleton />;
  if (!isServiceable) {
    return <UnavailableZoneScreen />;
  }
  // Only coverage gates Home; each feed owns its initial skeleton.
  if (!homeReady) return startupLoading ? <HomeLoader /> : <HomeTabSkeleton />;

  return (
    // BottomNavBar lives in HomeNavigationShell, outside the screen surface,
    // so it stays in place while Home/category pages transition underneath.
    <Animated.View entering={FadeIn.duration(220)} style={{ flex: 1,backgroundColor:'#FFFFFF' }}>
      {/* System icons follow the active palette contrast. */}
      {isFocused && <StatusBar style={sky ? SKY_SCENES[sky].statusBar : headerIsLight ? "dark" : "light"} />}
      <TimeToFullDisplay record={homeReady} />
      <ImageRequestPriorityBoundary priority={isFocused ? 'normal' : 'low'}>
      <HomeBrowseFeed
        startupLoading={startupLoading}
        onReady={finishStartup}
        readinessKey={homeBrowseDestination(content)}
        switching={switchingContent}
        onSelectCategory={openCategory}
        onScroll={scrollHandler}
        onResetScroll={resetScroll}
        activeTab={content.activeTab}
        sweets={content.sweets}
        udupi={content.udupi}
        udupiTab={udupiTab}
        tileView={content.tileView}
        header={categorySpacer}
        listRef={listRef}
      />
      </ImageRequestPriorityBoundary>
      <Animated.View onLayout={onCategoryLayout} style={[styles.categoryRow, { top: topHeaderHeight }, categoryFollow]}>
        {categoryHeader}
      </Animated.View>
      <BackToTopButton scrollY={scrollY} navHidden={navHidden} position={backToTopPosition} onPress={backToTop} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ categoryRow: { position: 'absolute', left: 0, right: 0, zIndex: 5 } });
