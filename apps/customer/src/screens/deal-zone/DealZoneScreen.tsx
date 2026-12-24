import { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { DealZoneCoinConfig } from '../../../../../packages/home-content/dealZone.js';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { ProductDetailSheet } from '../../components/ProductDetailSheet/ProductDetailSheet';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { APP_FONT } from '../../theme/fonts';
import type { AppStackParamList } from '../../navigation/types';
import type { Product } from '../home/products/types';
import { horizontalProductCardWidth } from '../home/products/horizontalProductLayout';
import { DealProductCard } from './components/DealProductCard';
import { DealRailSection } from './components/DealRailSection';
import { DealTabsBar } from './components/DealTabsBar';
import { DealZoneHero, DEAL_ZONE_HERO_CONTENT_HEIGHT } from './components/DealZoneHero';
import { DealZoneSkeleton } from './components/DealZoneSkeleton';
import { DealZoneStickyHeader, DEAL_ZONE_STICKY_BAR_HEIGHT } from './components/DealZoneStickyHeader';
import { OfferCoinsRow } from './components/OfferCoinsRow';
import { OfferZoneDivider } from './components/OfferZoneDivider';
import { useDealZone, type DealZoneItem, type DealZoneSection } from './useDealZone';

type Props = NativeStackScreenProps<AppStackParamList, 'DealZone'>;

type FeedRow =
  | { key: 'tabs'; type: 'tabs' }
  | { key: string; type: 'grid-row'; items: DealZoneItem[] }
  | { key: 'empty'; type: 'empty'; message: string };

const GRID_COLUMNS = 3;
const GRID_GAP = 10;
const SIDE_PAD = 16;

export function DealZoneScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data, isLoading, isError, refetch, isRefetching } = useDealZone();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [statusDark, setStatusDark] = useState(false);
  const [tabsPinned, setTabsPinned] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);
  const [heroHeight, setHeroHeight] = useState(0);

  const scrollY = useSharedValue(0);
  const heroEnabled = data?.hero.enabled ?? true;
  const heroBg = data?.hero.backgroundColor || '#1E5B33';
  const stickyHeaderHeight = insets.top + DEAL_ZONE_STICKY_BAR_HEIGHT;
  const effectiveHeroHeight = heroHeight > 0 ? heroHeight : insets.top + DEAL_ZONE_HERO_CONTENT_HEIGHT;
  const collapseAt = heroEnabled ? Math.max(48, effectiveHeroHeight - stickyHeaderHeight) : 0;
  const pinAt = headerHeight > stickyHeaderHeight ? headerHeight - stickyHeaderHeight : Number.MAX_SAFE_INTEGER;

  // Match the exact card widths used across Home rails and 3-column grids.
  const railCardWidth = horizontalProductCardWidth(width);
  const gridCardWidth = Math.floor((width - SIDE_PAD * 2 - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  // Paint the top overscroll gap with the hero's emerald surface so pulling
  // down on iOS never reveals a blank white band above the hero.
  const overscrollStyle = useAnimatedStyle(() => ({
    height: scrollY.value < 0 ? Math.min(360, -scrollY.value + insets.top + 8) : 0,
    opacity: scrollY.value < 0 ? 1 : 0,
  }));

  useAnimatedReaction(
    () => !heroEnabled || scrollY.value >= collapseAt - 12,
    (next, prev) => {
      if (next !== prev) runOnJS(setStatusDark)(next);
    },
    [heroEnabled, collapseAt],
  );

  useAnimatedReaction(
    () => scrollY.value >= pinAt,
    (next, prev) => {
      if (next !== prev) runOnJS(setTabsPinned)(next);
    },
    [pinAt],
  );

  const onHeaderLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (next > 0) setHeaderHeight((prev) => (Math.abs(prev - next) < 1 ? prev : next));
  }, []);

  const onHeroLayout = useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (next > 0) setHeroHeight((prev) => (Math.abs(prev - next) < 1 ? prev : next));
  }, []);

  const handleShare = useCallback(() => {
    void Share.share({
      message: 'Check out today’s best grocery deals on Gloceries Deal Zone!',
    }).catch(() => {});
  }, []);

  const handleSearch = useCallback(() => {
    navigation.navigate('Search');
  }, [navigation]);

  const handleViewAll = useCallback(
    (section: DealZoneSection) => {
      navigation.navigate('HomeSectionCollection', {
        title: section.title,
        products: section.items.map((item) => item.product),
        showDiscountBadge: true,
      });
    },
    [navigation],
  );

  const handlePressItem = useCallback((item: DealZoneItem) => {
    setSelectedProduct(item.product);
  }, []);

  const gridTabs = useMemo(() => data?.gridTabs ?? [], [data?.gridTabs]);
  const activeTab = useMemo(() => {
    if (!gridTabs.length) return undefined;
    return gridTabs.find((t) => t.slug === selectedSlug) ?? gridTabs[0];
  }, [gridTabs, selectedSlug]);

  const handlePressCoin = useCallback(
    (coin: DealZoneCoinConfig) => {
      if (!coin.targetSlug || !data) return;
      const targetTab = data.gridTabs.find((t) => t.slug === coin.targetSlug);
      if (targetTab) {
        setSelectedSlug(targetTab.slug);
        return;
      }
      const targetRail = data.rails.find((r) => r.slug === coin.targetSlug);
      if (targetRail && targetRail.items.length > 0) {
        handleViewAll(targetRail);
      }
    },
    [data, handleViewAll],
  );

  // Keeping everything above the tabs inside ListHeaderComponent gives a single
  // exact pin offset (headerHeight - stickyHeaderHeight) so the sticky tab bar
  // never overlaps the hero and never duplicates.
  const listHeader = useMemo(() => {
    if (!data) return null;
    const topRails = data.rails.slice(0, 2);
    const lowerRails = data.rails.slice(2);
    return (
      <View onLayout={onHeaderLayout}>
        {data.hero.enabled && (
          <View onLayout={onHeroLayout}>
            <DealZoneHero
              hero={data.hero}
              topInset={insets.top}
              onShare={handleShare}
              onSearch={handleSearch}
            />
          </View>
        )}
        {data.needsLocation && (
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('SelectLocation')}
            style={styles.locationBanner}
          >
            <Text style={styles.locationTitle}>Set your location for live store deals</Text>
            <Text style={styles.locationAction}>Choose ›</Text>
          </Pressable>
        )}
        {topRails.map((section) => (
          <DealRailSection
            key={section.id}
            section={section}
            cardWidth={railCardWidth}
            onViewAll={handleViewAll}
            onPressItem={handlePressItem}
          />
        ))}
        {(lowerRails.length > 0 || data.coins.length > 0) && (
          <OfferZoneDivider label={data.hero.eyebrow || 'Offer Zone'} />
        )}
        {lowerRails.map((section) => (
          <DealRailSection
            key={section.id}
            section={section}
            cardWidth={railCardWidth}
            onViewAll={handleViewAll}
            onPressItem={handlePressItem}
          />
        ))}
        {data.coins.length > 0 && (
          <OfferCoinsRow coins={data.coins} onPressCoin={handlePressCoin} />
        )}
      </View>
    );
  }, [
    data,
    onHeaderLayout,
    onHeroLayout,
    insets.top,
    handleShare,
    handleSearch,
    navigation,
    railCardWidth,
    handleViewAll,
    handlePressItem,
    handlePressCoin,
  ]);

  const rows = useMemo<FeedRow[]>(() => {
    const out: FeedRow[] = [];
    if (!data) return out;
    if (gridTabs.length > 0) {
      out.push({ key: 'tabs', type: 'tabs' });
    }
    const activeItems = activeTab?.items ?? [];
    if (activeItems.length === 0) {
      out.push({
        key: 'empty',
        type: 'empty',
        message: data.needsLocation
          ? 'Set your delivery location to see live deals and stock near you.'
          : 'No active deals in this tab right now. Check back soon!',
      });
    } else {
      for (let i = 0; i < activeItems.length; i += GRID_COLUMNS) {
        out.push({
          key: `grid-${activeTab?.slug ?? 'default'}-${i}`,
          type: 'grid-row',
          items: activeItems.slice(i, i + GRID_COLUMNS),
        });
      }
    }
    return out;
  }, [data, gridTabs, activeTab]);

  const renderRow = useCallback(
    ({ item }: { item: FeedRow }) => {
      switch (item.type) {
        case 'tabs':
          return (
            <View
              pointerEvents={tabsPinned ? 'none' : 'auto'}
              style={tabsPinned ? styles.hiddenInlineTabs : undefined}
            >
              <DealTabsBar
                tabs={gridTabs}
                activeSlug={activeTab?.slug ?? ''}
                onSelect={setSelectedSlug}
              />
            </View>
          );
        case 'grid-row':
          return (
            <View style={styles.gridRow}>
              {item.items.map((entry) => (
                <DealProductCard
                  key={entry.product.id}
                  item={entry}
                  width={gridCardWidth}
                  onPress={handlePressItem}
                />
              ))}
            </View>
          );
        case 'empty':
          return (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>{item.message}</Text>
            </View>
          );
      }
    },
    [tabsPinned, gridTabs, activeTab?.slug, gridCardWidth, handlePressItem],
  );

  if (isLoading && !data) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <DealZoneSkeleton topInset={insets.top} />
      </View>
    );
  }

  if (isError && !data) {
    return (
      <View style={styles.errorBox}>
        <StatusBar style="dark" />
        <Text style={styles.errorTitle}>Couldn’t load Deal Zone</Text>
        <Text style={styles.errorSubtitle}>Check your connection and try again.</Text>
        <Pressable accessibilityRole="button" onPress={() => void refetch()} style={styles.retryBtn}>
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style={statusDark ? 'dark' : 'light'} />
      {heroEnabled && (
        <Animated.View
          pointerEvents="none"
          style={[styles.overscrollFill, { backgroundColor: heroBg }, overscrollStyle]}
        />
      )}
      <Animated.FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderRow}
        ListHeaderComponent={listHeader}
        onScroll={onScroll}
        scrollEventThrottle={16}
        bounces={false}
        overScrollMode="never"
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        windowSize={3}
        maxToRenderPerBatch={4}
        contentContainerStyle={{ paddingBottom: insets.bottom + 128, paddingTop: heroEnabled ? 0 : stickyHeaderHeight }}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={heroEnabled ? '#FFFFFF' : '#1E5B33'}
            progressBackgroundColor="#FFFFFF"
          />
        }
      />

      <DealZoneStickyHeader
        scrollY={scrollY}
        topInset={insets.top}
        collapseAt={collapseAt}
        alwaysVisible={!heroEnabled}
        interactive={statusDark || !heroEnabled}
        onShare={handleShare}
        onSearch={handleSearch}
      />

      {tabsPinned && gridTabs.length > 0 && (
        <View testID="deal-zone-pinned-tabs" style={[styles.pinnedTabs, { top: stickyHeaderHeight }]}>
          <DealTabsBar
            tabs={gridTabs}
            activeSlug={activeTab?.slug ?? ''}
            onSelect={setSelectedSlug}
          />
        </View>
      )}

      {selectedProduct && (
        <ProductDetailSheet
          product={selectedProduct}
          visible
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  overscrollFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 0,
  },
  locationBanner: {
    marginHorizontal: 16,
    marginTop: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1FAE5',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  locationTitle: {
    flex: 1,
    fontFamily: APP_FONT.medium,
    fontSize: 13,
    color: '#065F46',
  },
  locationAction: {
    fontFamily: APP_FONT.bold,
    fontSize: 13,
    color: '#1E5B33',
  },
  hiddenInlineTabs: {
    opacity: 0,
  },
  pinnedTabs: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 19,
    backgroundColor: '#FFFFFF',
  },
  gridRow: {
    flexDirection: 'row',
    paddingHorizontal: SIDE_PAD,
    paddingTop: 14,
    gap: GRID_GAP,
    backgroundColor: '#FFFFFF',
  },
  emptyBox: {
    paddingHorizontal: 24,
    paddingVertical: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: APP_FONT.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#6B7280',
    textAlign: 'center',
  },
  errorBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 10,
  },
  errorTitle: {
    fontFamily: APP_FONT.bold,
    fontSize: 18,
    color: '#111827',
  },
  errorSubtitle: {
    fontFamily: APP_FONT.regular,
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 6,
    borderRadius: 10,
    backgroundColor: '#1E5B33',
    paddingHorizontal: 24,
    paddingVertical: 11,
  },
  retryText: {
    fontFamily: APP_FONT.semibold,
    fontSize: 14,
    color: '#FFFFFF',
  },
});
