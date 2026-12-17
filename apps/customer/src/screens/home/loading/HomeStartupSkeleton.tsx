import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeTabSkeleton } from './HomeTabSkeleton';
import { HOME_DATA_WAIT_MS } from './HomeFeedReadiness';
import { useHomeStartupCover } from './homeStartupCover';

// Never hold the whole screen longer than the feed's own slow-data limit, so
// its Retry message can show.
const MAX_COVER_MS = HOME_DATA_WAIT_MS + 2_000;

/** Full-screen Home skeleton for app opening: header, search, tabs, feed, bar. */
export function HomeStartupSkeleton() {
  const insets = useSafeAreaInsets();
  const setCovered = useHomeStartupCover(state => state.setCovered);
  useEffect(() => {
    const timer = setTimeout(() => setCovered(false), MAX_COVER_MS);
    return () => clearTimeout(timer);
  }, [setCovered]);
  return <Animated.View testID="home-startup-skeleton" exiting={FadeOut.duration(200).reduceMotion(ReduceMotion.System)}
    style={[StyleSheet.absoluteFill, styles.root, { paddingTop: insets.top + 12 }]}>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.header}>
      <View style={styles.headerRow}>
        <View style={styles.headerText}><View style={[styles.block, { height: 20, width: '62%' }]} /><View style={[styles.block, { height: 12, width: '82%' }]} /></View>
        <View style={[styles.block, styles.avatar]} />
      </View>
      <View style={styles.searchRow}><View style={[styles.block, styles.search]} /><View style={[styles.block, styles.searchSide]} /></View>
      <View style={styles.tabs}>{Array.from({ length: 5 }, (_, index) => <View key={index} style={[styles.block, styles.tab]} />)}</View>
    </View>
    <HomeTabSkeleton label="Loading home" />
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.bar, { paddingBottom: insets.bottom + 10 }]}>
      {Array.from({ length: 4 }, (_, index) => <View key={index} style={styles.barItem}><View style={[styles.block, styles.barIcon]} /><View style={[styles.block, styles.barLabel]} /></View>)}
    </View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#FFFFFF', zIndex: 100, elevation: 100 },
  block: { backgroundColor: '#ECEEF1', borderRadius: 8 },
  header: { paddingHorizontal: 20, gap: 14, paddingBottom: 6 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  headerText: { flex: 1, gap: 10 },
  avatar: { width: 48, height: 48, borderRadius: 24 },
  searchRow: { flexDirection: 'row', gap: 10 },
  search: { flex: 1, height: 48, borderRadius: 16 },
  searchSide: { width: 92, height: 48, borderRadius: 16 },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { flex: 1, height: 64, borderTopLeftRadius: 15, borderTopRightRadius: 15, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-around', paddingTop: 12, backgroundColor: '#FFFFFF', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E6E8EB' },
  barItem: { alignItems: 'center', gap: 6 },
  barIcon: { width: 26, height: 26, borderRadius: 8 },
  barLabel: { width: 44, height: 9 },
});
