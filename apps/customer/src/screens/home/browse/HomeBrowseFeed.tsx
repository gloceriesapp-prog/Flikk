import { memo, useCallback, useContext, useLayoutEffect, useMemo, type ReactElement } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, type ScrollHandlerProcessed } from 'react-native-reanimated';
import { HomeCategoryContent, homeCategoryKind } from '../category-page/HomeCategoryContent';
import { CategoryDeliveryNote, MEAT_CATEGORIES } from '../category-page/components/CategoryDeliveryNote';
import { useManagedHomeSectionItems } from '../content/ManagedHomeTab';
import { CHRISTMAS_CARDS_ID } from '../content/contracts';
import type { HomeContentKey } from '../content/contracts';
import type { RemoteHomeTab } from '../data/useHomeTabs';
import { HomeTabExtras, HomeTabTileGrid } from '../hometab/HomeTabTileGrid';
import { FestivalBanner } from '../festival/banner/FestivalBanner';
import { FestivalGreetingPanel } from '../festival/greeting/FestivalGreetingPanel';
import { UdupiWelcomeBanner, UDUPI_WELCOME_IMAGE } from '../regional/components/UdupiWelcomeBanner';
import { useAllTabSectionItems } from '../sections/AllTabSections';
import { SweetsTabContent } from '../sweets/SweetsTabContent';
import { useHeaderTint } from '../header-theme/homeHeaderTheme';
import { HomeHeaderHeightContext } from '../top-header/homeHeaderLayout';
import { useImageLookahead } from '../../../components/media/useImageLookahead';
import { ImageRequestPriorityBoundary } from '../../../components/media/ImageRequestPriority';
import type { HomeBrowseItem } from './homeBrowseTypes';

interface ListProps { header: ReactElement; onScroll: ScrollHandlerProcessed; onResetScroll: () => void }
interface FeedProps extends ListProps {
  onSelectCategory: (id: string) => void;
  activeTab?: RemoteHomeTab;
  sweets: boolean;
  udupi: boolean;
  udupiTab?: RemoteHomeTab;
}
const sectionKey = (item: HomeBrowseItem) => item.key;
const sectionImages = (item: HomeBrowseItem) => item.getImageUrls?.() ?? [];
const FOOTER = <View className="h-60" />;

// One vertical virtualizer, including for managed categories. Batch whole
// sections individually so their product cards never all mount in one commit.
function HomeBrowseList({ items, header, onScroll, onResetScroll }: ListProps & { items: HomeBrowseItem[] }) {
  const headerHeight = useContext(HomeHeaderHeightContext);
  useLayoutEffect(onResetScroll, [onResetScroll]);
  const rows = useMemo(() => [{ key: '__home-category-header', node: header }, ...items], [header, items]);
  const { visibleIndices, onViewableItemsChanged, viewabilityConfig, parentPriority } = useImageLookahead<HomeBrowseItem>(rows, sectionImages, 2, 3);
  const renderSection = useCallback(({ item, index }: { item: HomeBrowseItem; index: number }) => (
    <ImageRequestPriorityBoundary priority={parentPriority === 'low' || !visibleIndices.has(index) ? 'low' : 'high'}>{item.node}</ImageRequestPriorityBoundary>
  ), [visibleIndices, parentPriority]);
  const tint = useHeaderTint();
  const spacerStyle = useAnimatedStyle(() => ({ backgroundColor: tint.value }));
  const spacer = useMemo(() => <Animated.View style={[{ height: headerHeight }, spacerStyle]} />, [headerHeight, spacerStyle]);
  return <Animated.FlatList style={{ flex: 1,backgroundColor:'#FFFFFF' }} data={rows} keyExtractor={sectionKey} renderItem={renderSection}
    onViewableItemsChanged={onViewableItemsChanged} viewabilityConfig={viewabilityConfig}
    initialNumToRender={2} windowSize={3} maxToRenderPerBatch={1} updateCellsBatchingPeriod={50}
    removeClippedSubviews={false} ListFooterComponent={FOOTER} ListHeaderComponent={spacer}
    stickyHeaderIndices={[1]} onScroll={onScroll} scrollEventThrottle={16} bounces={false} overScrollMode="never" />;
}

// These observers exist only while All is visible; hidden modes do not keep
// rendering its feed updates or assigning all of its product rows.
function AllFeed({ onSelectCategory, ...list }: ListProps & { onSelectCategory: (id: string) => void }) {
  const items = useAllTabSectionItems(onSelectCategory);
  return <HomeBrowseList {...list} items={items} />;
}

function ManagedFeed({ tabKey, tab, udupi, ...list }: ListProps & { tabKey: HomeContentKey; tab?: RemoteHomeTab; udupi: boolean }) {
  const sections = useManagedHomeSectionItems(tabKey);
  const items = useMemo(() => {
    const rows: HomeBrowseItem[] = [];
    if (udupi) rows.push({ key: 'udupi-welcome', getImageUrls: () => [tab?.headerImageUrl || UDUPI_WELCOME_IMAGE], node: <UdupiWelcomeBanner imageUrl={tab?.headerImageUrl} /> });
    if (tabKey === 'meat') rows.push({ key: 'delivery-note', node: <CategoryDeliveryNote categories={MEAT_CATEGORIES} /> });
    if (tabKey === 'festivals' && tab?.festival?.enabled) {
      const festival = tab.festival;
      if (festival.bannerImageUri) rows.push({ key: 'festival-welcome', getImageUrls: () => [festival.bannerImageUri!], node: <FestivalBanner uri={festival.bannerImageUri} label={festival.title} backgroundColor={festival.backgroundColor} /> });
      rows.push(...sections.filter(section => section.key === CHRISTMAS_CARDS_ID));
      rows.push({ key: 'festival-greeting', node: <View style={{ backgroundColor: festival.backgroundColor }}><FestivalGreetingPanel festival={festival} /></View> });
    }
    if (tab && tabKey !== 'festivals' && !tabKey.startsWith('custom-')) rows.push({ key: 'tab-extras', getImageUrls: () => tab.banners.map(banner => banner.imageUrl), node: <HomeTabExtras tab={tab} showCategoryTiles={false} categoryStyle={tabKey === 'meat' ? 'meat' : 'default'} /> });
    rows.push(...sections.filter(section => tabKey !== 'festivals' || !tab?.festival?.enabled || section.key !== CHRISTMAS_CARDS_ID));
    if (tab && tabKey === 'festivals' && (tab.tiles.length || tab.banners.length)) rows.push({ key: 'festival-extras', getImageUrls: () => [...tab.banners, ...tab.tiles].map(item => item.imageUrl), node: <HomeTabTileGrid tab={tab} showProducts={false} /> });
    return rows;
  }, [sections, tab, tabKey, udupi]);
  return <HomeBrowseList {...list} items={items} />;
}

export const HomeBrowseFeed = memo(function HomeBrowseFeed({ activeTab, sweets, udupi, udupiTab, onSelectCategory, ...list }: FeedProps) {
  const tab = udupi ? udupiTab : activeTab;
  const kind = tab ? homeCategoryKind(tab) : undefined;
  const tabKey: HomeContentKey | undefined = tab?.contentKey?.startsWith('custom-')
    ? tab.contentKey as HomeContentKey
    : udupi && (!tab || kind === 'regional') ? 'regional'
    : kind === 'groceries' ? 'grocery'
    : kind === 'fresh' || kind === 'regional' || kind === 'meat' ? kind
    : kind === 'festival' || kind === 'festivals' ? 'festivals' : undefined;
  if (tabKey) return <ManagedFeed key={`${udupi ? 'udupi' : 'category'}:${tab?.id ?? tabKey}`} {...list} tabKey={tabKey} tab={tab} udupi={udupi} />;
  if (tab) return <HomeBrowseList key={tab.id} {...list} items={[
    ...(udupi ? [{ key: 'udupi-welcome', getImageUrls: () => [tab.headerImageUrl || UDUPI_WELCOME_IMAGE], node: <UdupiWelcomeBanner imageUrl={tab.headerImageUrl} /> }] : []),
    { key: tab.id, getImageUrls: () => [...tab.banners, ...tab.tiles].map(item => item.imageUrl), node: <HomeCategoryContent tab={tab} /> },
  ]} />;
  if (sweets) return <HomeBrowseList {...list} items={[{ key: 'sweets', node: <SweetsTabContent /> }]} />;
  return <AllFeed {...list} onSelectCategory={onSelectCategory} />;
});
