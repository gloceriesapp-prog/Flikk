import { FlashList } from '@shopify/flash-list';
import { headerBannerBackground } from '../header-theme/homeHeaderPalette';
import { quickCategoryBannerImage } from '../../../../../../packages/home-content/quickCategoryBanners.js';
import { useAppConfig } from '../../../api/appConfig';
import { QuickCategoryHeaderBanner } from '../quick-category-banner/QuickCategoryHeaderBanner';
import { homeReadinessScope } from '../loading/homeReadinessCache';
import { useAuthStore } from '../../../store/useAuthStore';
import { HomeFeedReadiness } from '../loading/HomeFeedReadiness';
import { useLocationStore } from '../../../store/useLocationStore';
import { memo, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactElement, type RefObject } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, type ScrollHandlerProcessed } from 'react-native-reanimated';
import { HomeCategoryContent, homeCategoryKind } from '../category-page/HomeCategoryContent';
import { useManagedHomeSectionItems } from '../content/ManagedHomeTab';
import { CHRISTMAS_CARDS_ID } from '../content/contracts';
import type { HomeContentKey } from '../content/contracts';
import type { RemoteHomeTab } from '../data/useHomeTabs';
import { HomeTabExtras, HomeTabTileGrid } from '../hometab/HomeTabTileGrid';
import { FestivalBanner } from '../festival/banner/FestivalBanner';
import { FestivalGreetingPanel } from '../festival/greeting/FestivalGreetingPanel';
import { UdupiWelcomeBanner, UDUPI_WELCOME_IMAGE } from '../regional/components/UdupiWelcomeBanner';
import { useAllTabSectionItems } from '../sections/AllTabSections';
import { useSweetsSectionItems } from '../sweets/SweetsTabContent';
import { HomeTabSkeleton } from '../loading/HomeTabSkeleton';
import { useHeaderTint } from '../header-theme/homeHeaderTheme';
import { HomeHeaderHeightContext } from '../top-header/homeHeaderLayout';
import { useImageLookahead } from '../../../components/media/useImageLookahead';
import { ImageRequestPriorityBoundary } from '../../../components/media/ImageRequestPriority';
import type { HomeBrowseItem } from './homeBrowseTypes';
import { useSlidingBannerItems } from '../sliding-banners/useSlidingBanners';
import { pinCampaigns } from '../campaign-cards/pinCampaigns';
import { useCampaignTintStore } from '../campaign-cards/campaignTintStore';
import { TileViewContent } from '../app-tiles/views/TileViewContent';
import type { TileView } from '../app-tiles/appTiles';

const AnimatedFlashList = Animated.createAnimatedComponent(FlashList<HomeBrowseItem>);

// Home keeps a handle on whichever list is showing (Back to top).
export type HomeListHandle = { scrollToOffset: (params: { offset: number; animated?: boolean }) => void };
interface ListProps { listRef?: RefObject<HomeListHandle | null>; useFlash?: boolean; startupLoading?: boolean; onReady?: () => void; readinessKey: string; switching?: boolean; header: ReactElement; onScroll: ScrollHandlerProcessed; onResetScroll: () => void }
interface FeedProps extends ListProps {
  onSelectCategory: (id: string) => void;
  activeTab?: RemoteHomeTab;
  sweets: boolean;
  udupi: boolean;
  udupiTab?: RemoteHomeTab;
  tileView?: TileView;
}
const sectionKey = (item: HomeBrowseItem) => item.key;
const sectionImages = (item: HomeBrowseItem) => item.getImageUrls?.() ?? [];
const FOOTER = <View className="h-60" />;

// One vertical virtualizer, including for managed categories. Batch whole
// sections individually so their product cards never all mount in one commit.
function HomeBrowseList({ items: ownItems, bannerScreen = '', readinessKey, startupLoading, onReady, ...props }: ListProps & { items: HomeBrowseItem[]; bannerScreen?: string }) {
  const placedItems = useSlidingBannerItems(ownItems, bannerScreen);
  const campaigns = useCampaignTintStore(state => state.active) && bannerScreen === 'all';
  const items = useMemo(() => (campaigns ? pinCampaigns(placedItems) : placedItems), [campaigns, placedItems]);
  const location = useLocationStore(state => state.location);
  const customerId = useAuthStore(state => state.customerId);
  const sessionEpoch = useAuthStore(state => state.sessionEpoch);
  const scope = homeReadinessScope({ accountId: customerId, sessionEpoch, latitude: location?.latitude, longitude: location?.longitude, destination: readinessKey });
  const headerHeight = useContext(HomeHeaderHeightContext);
  const [categoryHeight, setCategoryHeight] = useState(0);
  const onHeaderLayout = useCallback((event: LayoutChangeEvent) => setCategoryHeight(event.nativeEvent.layout.height), []);
  return <HomeFeedReadiness key={scope} scopeKey={scope} startup={startupLoading && !props.switching} onReady={onReady} top={headerHeight + categoryHeight}>
    {(ready, onLayout) => <HomeBrowseListContent {...props} readinessKey={readinessKey} items={items} ready={ready} onReadyLayout={onLayout} onHeaderLayout={onHeaderLayout} />}
  </HomeFeedReadiness>;
}
function HomeBrowseListContent({ items, header, onScroll, onResetScroll, switching = false, useFlash = false, ready, onReadyLayout, onHeaderLayout, listRef }: ListProps & {
  items: HomeBrowseItem[]; ready: boolean; onReadyLayout: () => void; onHeaderLayout: (event: LayoutChangeEvent) => void;
}) {
  const headerHeight = useContext(HomeHeaderHeightContext);
  useLayoutEffect(onResetScroll, [onResetScroll]);
  const rows = useMemo(() => [{ key: '__home-category-header', node: <View onLayout={onHeaderLayout}>{header}</View> }, ...(switching ? SWITCHING_ITEMS : items)], [header, items, switching, onHeaderLayout]);
  const { visibleIndices, onViewableItemsChanged, viewabilityConfig, parentPriority } = useImageLookahead<HomeBrowseItem>(rows, sectionImages, 2, 3);
  const renderSection = useCallback(({ item, index }: { item: HomeBrowseItem; index: number }) => (
    <View accessibilityElementsHidden={!ready && index > 0} importantForAccessibility={!ready && index > 0 ? 'no-hide-descendants' : 'auto'}><ImageRequestPriorityBoundary priority={parentPriority === 'low' || !visibleIndices.has(index) ? 'low' : 'high'}>{item.node}</ImageRequestPriorityBoundary></View>
  ), [visibleIndices, parentPriority, ready]);
  // The header's bottom colour, so no lighter seam shows under it.
  const tint = useHeaderTint('bottom');
  const spacerStyle = useAnimatedStyle(() => ({ backgroundColor: tint.value }));
  const spacer = useMemo(() => <Animated.View style={[{ height: headerHeight }, spacerStyle]} />, [headerHeight, spacerStyle]);
  const common = {
    style: { flex: 1, backgroundColor: '#FFFFFF' }, data: rows, keyExtractor: sectionKey, renderItem: renderSection,
    onLayout: onReadyLayout, scrollEnabled: ready, onViewableItemsChanged, viewabilityConfig,
    ListFooterComponent: FOOTER, ListHeaderComponent: spacer, onScroll,
    scrollEventThrottle: 16, bounces: false, overScrollMode: 'never' as const,
    contentInsetAdjustmentBehavior: 'never' as const,
  };
  // Pin the category row (rows[0]). FlatList counts ListHeaderComponent as
  // index 0, so it needs [1]; FlashList counts data rows only, so [0].
  // The animated wrappers' ref types differ per list; both expose scrollToOffset.
  return useFlash ? <AnimatedFlashList ref={listRef as never} {...common} getItemType={sectionKey} stickyHeaderIndices={[0]} drawDistance={900} maintainVisibleContentPosition={{ disabled: true }} />
    : <Animated.FlatList ref={listRef as never} {...common} stickyHeaderIndices={[1]} initialNumToRender={3} windowSize={7} maxToRenderPerBatch={2} updateCellsBatchingPeriod={30} removeClippedSubviews={false} />;
}

// These observers exist only while All is visible; hidden modes do not keep
// rendering its feed updates or assigning all of its product rows.
function AllFeed({ onSelectCategory, ...list }: ListProps & { onSelectCategory: (id: string) => void }) {
  const items = useAllTabSectionItems(onSelectCategory);
  return <HomeBrowseList {...list} items={items} bannerScreen="all" />;
}

function ManagedFeed({ tabKey, tab, udupi, ...list }: ListProps & { tabKey: HomeContentKey; tab?: RemoteHomeTab; udupi: boolean }) {
  // Fresh shows its admin posters inside its card carousel, not stacked.
  const sections = useManagedHomeSectionItems(tabKey, tabKey === 'fresh' ? tab?.banners : undefined);
  const items = useMemo(() => {
    const rows: HomeBrowseItem[] = [];
    if (tab && !udupi && (tabKey !== 'festivals' || !tab.festival?.enabled)) rows.push({ key: 'quick-category-header-banner', getImageUrls: () => tab.headerImageUrl ? [tab.headerImageUrl] : [], node: <QuickCategoryHeaderBanner tab={tab} /> });
    if (udupi) rows.push({ key: 'udupi-welcome', getImageUrls: () => [tab?.headerImageUrl || UDUPI_WELCOME_IMAGE], node: <UdupiWelcomeBanner imageUrl={tab?.headerImageUrl} /> });
    if (tabKey === 'festivals' && tab?.festival?.enabled) {
      const festival = tab.festival;
      if (tab.headerImageUrl || festival.bannerImageUri) rows.push({ key: 'festival-welcome', getImageUrls: () => [tab.headerImageUrl || festival.bannerImageUri!], node: <FestivalBanner uri={tab.headerImageUrl || festival.bannerImageUri!} label={festival.title} backgroundColor={headerBannerBackground(tab)} /> });
      else rows.push({ key: 'quick-category-header-banner', node: <QuickCategoryHeaderBanner tab={tab} /> });
      rows.push(...sections.filter(section => section.key === CHRISTMAS_CARDS_ID));
      rows.push({ key: 'festival-greeting', node: <View style={{ backgroundColor: festival.backgroundColor }}><FestivalGreetingPanel festival={festival} /></View> });
    }
    if (tab && tabKey !== 'festivals' && tabKey !== 'fresh' && !tabKey.startsWith('custom-')) rows.push({ key: 'tab-extras', getImageUrls: () => tab.banners.map(banner => banner.imageUrl), node: <HomeTabExtras tab={tab} showCategoryTiles={false} categoryStyle={tabKey === 'meat' ? 'meat' : 'default'} /> });
    rows.push(...sections.filter(section => tabKey !== 'festivals' || !tab?.festival?.enabled || section.key !== CHRISTMAS_CARDS_ID));
    if (tab && tabKey === 'festivals' && (tab.tiles.length || tab.banners.length)) rows.push({ key: 'festival-extras', getImageUrls: () => [...tab.banners, ...tab.tiles].map(item => item.imageUrl), node: <HomeTabTileGrid tab={tab} showProducts={false} /> });
    return rows;
  }, [sections, tab, tabKey, udupi]);
  return <HomeBrowseList {...list} items={items} bannerScreen={tab?.id} useFlash={tabKey !== 'festivals'} />;
}

function SweetsFeed({ tab, ...list }: ListProps & { tab?: RemoteHomeTab }) {
  const items = useSweetsSectionItems({ bannerImageUrl: tab?.headerImageUrl || tab?.banners[0]?.imageUrl, categoryImageUrl: tab?.imageUrl });
  return <HomeBrowseList {...list} items={items} bannerScreen={tab?.id} />;
}

const SWITCHING_ITEMS: HomeBrowseItem[] = [{ key: 'tab-switching', node: <HomeTabSkeleton testID="home-tab-switching" /> }];

interface KeepAliveEntry {
  key: string;
  props: FeedProps;
}

const MAX_KEEP_ALIVE_FEEDS = 2;

function renderFeedContent(
  { activeTab, sweets, udupi, udupiTab, tileView, onSelectCategory, ...list }: FeedProps,
  copy: Record<string, string>,
) {
  const tileItems = tileView ? [{ key: `tile-${tileView}`, node: <TileViewContent view={tileView} /> }] : [];
  const sourceTab = udupi ? udupiTab : activeTab;
  const banner = quickCategoryBannerImage(copy, sourceTab ?? { id: 'builtin-sweets', name: 'Sweets' });
  const tab = sourceTab && banner ? { ...sourceTab, headerImageUrl: banner } : sourceTab;
  const kind = tab ? homeCategoryKind(tab) : undefined;
  if (tileView) return <HomeBrowseList key={`tile:${tileView}`} {...list} items={tileItems} />;
  if (kind === 'sweets' || (!tab && sweets)) return <SweetsFeed key={tab?.id ?? 'sweets'} {...list} tab={tab ?? (banner ? { id: 'builtin-sweets', name: 'Sweets', headerImageUrl: banner, tiles: [], banners: [] } : undefined)} />;
  const tabKey: HomeContentKey | undefined = tab?.contentKey?.startsWith('custom-')
    ? tab.contentKey as HomeContentKey
    : udupi && (!tab || kind === 'regional') ? 'regional'
    : kind === 'groceries' ? 'grocery'
    : kind === 'fresh' || kind === 'regional' || kind === 'meat' ? kind
    : kind === 'festival' || kind === 'festivals' ? 'festivals' : undefined;
  if (tabKey) return <ManagedFeed key={`${udupi ? 'udupi' : 'category'}:${tab?.id ?? tabKey}`} {...list} tabKey={tabKey} tab={tab} udupi={udupi} />;
  if (tab) return <HomeBrowseList key={tab.id} {...list} bannerScreen={tab.id} items={[
    ...(!udupi ? [{ key: 'quick-category-header-banner', getImageUrls: () => tab.headerImageUrl ? [tab.headerImageUrl] : [], node: <QuickCategoryHeaderBanner tab={tab} /> }] : []),
    ...(udupi ? [{ key: 'udupi-welcome', getImageUrls: () => [tab.headerImageUrl || UDUPI_WELCOME_IMAGE], node: <UdupiWelcomeBanner imageUrl={tab.headerImageUrl} /> }] : []),
    { key: tab.id, getImageUrls: () => [...tab.banners, ...tab.tiles].map(item => item.imageUrl), node: <HomeCategoryContent tab={tab} /> },
  ]} />;
  return <AllFeed {...list} onSelectCategory={onSelectCategory} />;
}

const feedStyles = StyleSheet.create({
  slot: { flex: 1 },
  hidden: { display: 'none' },
});

export const HomeBrowseFeed = memo(function HomeBrowseFeed(props: FeedProps) {
  const { copy } = useAppConfig();
  const activeKey = props.readinessKey;
  const [cache, setCache] = useState<KeepAliveEntry[]>(() => (props.switching ? [] : [{ key: activeKey, props }]));
  const [seenKey, setSeenKey] = useState(activeKey);
  const [seenSwitching, setSeenSwitching] = useState(props.switching);

  // Update the bounded LRU cache before painting without mutating refs during render.
  if (props.switching !== seenSwitching || activeKey !== seenKey) {
    setSeenSwitching(props.switching);
    setSeenKey(activeKey);
    if (!props.switching) {
      const next = cache.filter(entry => entry.key !== activeKey);
      next.push({ key: activeKey, props });
      if (next.length > MAX_KEEP_ALIVE_FEEDS) {
        const dropIndex = next.findIndex(entry => entry.key !== 'all' && entry.key !== activeKey);
        next.splice(dropIndex >= 0 ? dropIndex : 0, 1);
      }
      setCache(next);
    }
  }

  // Release/hide the active feed while a cold destination is still preparing.
  if (props.switching) return <HomeBrowseList key="switching" {...props} items={SWITCHING_ITEMS} />;

  const entries = cache.some(entry => entry.key === activeKey)
    ? cache
    : [...cache.slice(-(MAX_KEEP_ALIVE_FEEDS - 1)), { key: activeKey, props }];
  if (entries.length === 1) return renderFeedContent(props, copy);

  return (
    <View style={feedStyles.slot}>
      {entries.map((entry) => {
        const active = entry.key === activeKey;
        const slotProps = active
          ? props
          : { ...entry.props, listRef: undefined };
        return (
          <View
            key={entry.key}
            pointerEvents={active ? 'auto' : 'none'}
            accessibilityElementsHidden={!active}
            importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
            style={[feedStyles.slot, !active && feedStyles.hidden]}
          >
            <ImageRequestPriorityBoundary priority={active ? 'normal' : 'low'}>
              {renderFeedContent(slotProps, copy)}
            </ImageRequestPriorityBoundary>
          </View>
        );
      })}
    </View>
  );
});
