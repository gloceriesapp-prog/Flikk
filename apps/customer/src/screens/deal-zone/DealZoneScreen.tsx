import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { DealZoneCoinConfig } from '../../../../../packages/home-content/dealZone.js';
import { ScreenStatusBar as StatusBar } from '../../components/ScreenStatusBar';
import { ProductDetailSheet } from '../../components/ProductDetailSheet/ProductDetailSheet';
import { APP_FONT } from '../../theme/fonts';
import type { AppStackParamList } from '../../navigation/types';
import type { Product } from '../home/products/types';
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
  | { key: 'hero'; type: 'hero' }
  | { key: 'location-cta'; type: 'location-cta' }
  | { key: string; type: 'rail'; section: DealZoneSection }
  | { key: 'offer-divider'; type: 'offer-divider' }
  | { key: 'coins'; type: 'coins' }
  | { key: 'tabs'; type: 'tabs' }
  | { key: string; type: 'grid-row'; items: DealZoneItem[] }
  | { key: 'empty'; type: 'empty'; message: string };

const GRID_COLUMNS = 3;
const GRID_GAP = 10;
const SIDE_PAD = 12;

export function DealZoneScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { data, isLoading, isError, refetch, isRefetching } = useDealZone();
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [statusDark, setStatusDark] = useState(false);
  const [tabsPinned, setTabsPinned] = useState(false);
  const tabsOffsetY = useRef<number | null>(null);
  const scrollY = useSharedValue(0);
  const listRef = useRef<Animated.FlatList<FeedRow>>(null);
  const collapseAt = DEAL_ZONE_HERO_CONTENT_HEIGHT - 16;
  const stickyHeaderHeight = insets.top + DEAL_ZONE_STICKY_BAR_HEIGHT;

  const railCardWidth = Math.max(108, Math.min(132, Math.floor((width - 42) / 2.85)));
  const gridCardWidth = Math.floor((width - SIDE_PAD * 2 - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const handleMomentumOrEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = event.nativeEvent.contentOffset.y;
      const nextDark = y >= collapseAt - 12;
      setStatusDark((prev) => (prev === nextDark ? prev : nextDark));
      const pinAt = tabsOffsetY.current !== null ? tabsOffsetY.current - stickyHeaderHeight : null;
      const nextPinned = pinAt !== null && y >= pinAt;
      setTabsPinned((prev) => (prev === nextPinned ? prev : nextPinned));
    },
    [collapseAt, stickyHeaderHeight],
  );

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

  const { rows } = useMemo(() => {
    const out: FeedRow[] = [];
    if (!data) return { rows: out };
    if (data.hero.enabled) out.push({ key: 'hero', type: 'hero' });
    if (data.needsLocation) out.push({ key: 'location-cta', type: 'location-cta' });

    const topRails = data.rails.slice(0, 2);
    const lowerRails = data.rails.slice(2);
    for (const section of topRails) {
      out.push({ key: `rail-${section.id}`, type: 'rail', section });
    }

    if (lowerRails.length > 0 || data.coins.length > 0) {
      out.push({ key: 'offer-divider', type: 'offer-divider' });
    }
    for (const section of lowerRails) {
      out.push({ key: `rail-${section.id}`, type: 'rail', section });
    }
    if (data.coins.length > 0) out.push({ key: 'coins', type: 'coins' });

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
        const chunk = activeItems.slice(i, i + GRID_COLUMNS);
        out.push({ key: `grid-${activeTab?.slug ?? 'default'}-${i}`, type: 'grid-row', items: chunk });
      }
    }

    return { rows: out };
  }, [data, gridTabs, activeTab]);

  const renderRow = useCallback(
    ({ item }: { item: FeedRow }) => {
      if (!data) return null;
      switch (item.type) {
        case 'hero':
          return (
            <DealZoneHero
              hero={data.hero}
              topInset={insets.top}
              onShare={handleShare}
              onSearch={handleSearch}
            />
          );
        case 'location-cta':
          return (
            <Pressable
              accessibilityRole="button"
              onPress={() => navigation.navigate('SelectLocation')}
              style={styles.locationBanner}
            >
              <Text style={styles.locationTitle}>Set your location for live store deals</Text>
              <Text style={styles.locationAction}>Choose ›</Text>
            </Pressable>
          );
        case 'rail':
          return (
            <DealRailSection
              section={item.section}
              cardWidth={railCardWidth}
              onViewAll={handleViewAll}
              onPressItem={handlePressItem}
            />
          );
        case 'offer-divider':
          return <OfferZoneDivider label={data.hero.eyebrow || 'Offer Zone'} />;
        case 'coins':
          return <OfferCoinsRow coins={data.coins} onPressCoin={handlePressCoin} />;
        case 'tabs':
          return (
            <View onLayout={(event) => { tabsOffsetY.current = event.nativeEvent.layout.y; }}>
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
    [
      data,
      insets.top,
      handleShare,
      handleSearch,
      navigation,
      railCardWidth,
      handleViewAll,
      handlePressItem,
      handlePressCoin,
      gridTabs,
      activeTab?.slug,
      gridCardWidth,
    ],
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
      <Animated.FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderRow}
        onScroll={onScroll}
        onMomentumScrollEnd={handleMomentumOrEnd}
        onScrollEndDrag={handleMomentumOrEnd}
        scrollEventThrottle={16}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        windowSize={3}
        maxToRenderPerBatch={4}
        contentContainerStyle={{ paddingBottom: insets.bottom + 128 }}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor="#1E5B33" />
        }
      />

      <DealZoneStickyHeader
        scrollY={scrollY}
        topInset={insets.top}
        collapseAt={collapseAt}
        interactive={statusDark}
        onShare={handleShare}
        onSearch={handleSearch}
      />

      {tabsPinned && gridTabs.length > 0 && (
        <View style={[styles.pinnedTabs, { top: stickyHeaderHeight }]}>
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
