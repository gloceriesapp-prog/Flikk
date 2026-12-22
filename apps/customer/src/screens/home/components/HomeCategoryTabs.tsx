import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { CatalogueName } from '../../../features/language/content/useCatalogueName';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
// Home's header category row: picture + label per tab, All first. Tapping a
// tab swaps the Home body to that category in place (HomeScreen.tsx) instead
// of opening a page. Pictures reuse the Quick categories artwork rules.

import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useCopyImage } from '../../../api/appConfig';
import { QuickTabIcon } from '../quick-tab-icons/QuickTabIcon';
import {
  quickTabWidth,
  quickTabScrollOffset,
  QUICK_TAB_ICON_DP,
  QUICK_TAB_VISIBLE_COUNT,
} from '../quick-tab-icons/policy';
import { ALL_TAB, buildHeaderCategories } from '../data/categoryTabs';
import { useHomeTabs } from '../data/useHomeTabs';
import { GROCERY_QUICK_CATEGORY_IMAGE, quickCategoryArtwork } from '../quick-categories/data';
import {
  fadeProgress,
  useHeaderIsLight,
  useHeaderTint,
  useTintToWhite,
} from '../header-theme/homeHeaderTheme';
import { CategoryRowGradient } from '../header-theme/CategoryRowGradient';
import { isUdupiTab } from '../mode-switch/useHomeModeStore';
import { ActiveBurst, BURST_HEIGHT, SCROLLED_ACTIVE, ICON_CENTER, IconTile, ShowOnScroll, WAVE_HEIGHT, WAVE_JOIN_OVERLAP, WaveSegment, WaveTrack } from './CategoryTabDecor';
import {
  aimHomeCategoryTabs,
  categoryTabRestoreOffset,
  categoryTabScrollTarget,
  homeCategoryTabPosition as position,
  recordCategoryTabOffset,
} from './categoryTabScroll';

// One shared selection (a scalloped glow behind the icon and a bold wave
// under it) slides between tabs. Inactive icons sit on a soft rounded tile;
// a thin wave runs under the whole row.
export const evenTabWidth = quickTabWidth;
const SLIDE = {
  duration: 200,
  easing: Easing.out(Easing.cubic),
  reduceMotion: ReduceMotion.System,
};

export const HomeCategoryTabs = memo(function HomeCategoryTabs({
  activeId,
  onSelect,
  onPrepare,
  scrollY,
}: {
  activeId: string;
  onSelect: (id: string) => void;
  onPrepare?: (id: string) => void;
  scrollY?: SharedValue<number>;
}) {
  useLanguageRender();
  // Top colour at rest (under CategoryRowGradient), white once scrolled.
  const tint = useHeaderTint();
  const bottomTint = useHeaderTint('bottom');
  const light = useHeaderIsLight();
  const restingScroll = useSharedValue(0);
  const scroll = scrollY ?? restingScroll;
  // Share the header's colour and scroll-to-white transition without a second band.
  const rowStyle = useTintToWhite(scroll, tint);
  const inactiveLabelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(
      fadeProgress(scroll.value),
      [0, 1],
      [light ? '#101C10' : '#FFFFFF', '#101C10'],
    ),
  }));
  // Once the row is white the picked tab reads in brand pink, like its burst.
  const activeLabelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(fadeProgress(scroll.value), [0, 1], [light ? '#101C10' : '#FFFFFF', SCROLLED_ACTIVE]),
  }));
  const { data: allTabs = [] } = useHomeTabs();
  // Udupi has its own switch at the top of Home.
  const tabs = allTabs.filter((tab) => !isUdupiTab(tab));
  const groceryImage = useCopyImage(
    'home.quickCategories.groceryImageUrl',
    GROCERY_QUICK_CATEGORY_IMAGE,
  );
  // Admin App content; blank keeps the basket icon.
  const allImage = useCopyImage('home.categoryTabs.allImageUrl', '');
  const scrollRef = useRef<ScrollView>(null);
  // Five full tabs plus a half-tab preview advertise horizontal scrolling.
  const [initialOffset] = useState(() => ({ x: position.target ?? position.offset, y: 0 }));
  const scrollOffset = useRef(initialOffset.x);
  const restorePending = useRef(true);
  const contentWidth = useRef(0);
  const categories = buildHeaderCategories(tabs);
  const [rowWidth, setRowWidth] = useState(0);
  const window = useWindowDimensions();
  const viewportWidth = rowWidth || window.width;
  const tabWidth = quickTabWidth(viewportWidth, categories.length) ?? 72;
  const canScroll = categories.length > QUICK_TAB_VISIBLE_COUNT;
  // Two waves per tab, so the bold segment always lines up with the track.
  const wavePeriod = tabWidth / 2;
  const activeIndex = Math.max(
    0,
    categories.findIndex((category) => category.id === activeId),
  );
  const indicatorX = useSharedValue(activeIndex * tabWidth);
  useLayoutEffect(() => {
    indicatorX.value = withTiming(activeIndex * tabWidth, SLIDE);
  }, [activeIndex, tabWidth, indicatorX]);
  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
  }));

  const restorePosition = useCallback(
    (viewport: number, content: number) => {
      if (!restorePending.current || viewport <= 0 || content <= 0) return;
      restorePending.current = false;
      const x = quickTabScrollOffset(
        categoryTabRestoreOffset(position, viewport, content),
        viewport,
        categories.length,
      );
      position.offset = x;
      position.target = x > 0 ? x : null;
      scrollOffset.current = x;
      // A replacement feed starts already at the final offset; do not animate
      // from All again or replay an unfinished animation from the old feed.
      scrollRef.current?.scrollTo({ x, animated: false });
    },
    [categories.length],
  );

  const categoryIds = categories.map((category) => category.id).join('|');
  const revealTab = (id: string, revealNeighbours: boolean) => {
    if (!canScroll || !rowWidth) return;
    const frames = categoryIds
      .split('|')
      .map((key, index) => ({ id: key, x: index * tabWidth, width: tabWidth }));
    const rawTarget = categoryTabScrollTarget({
      tabs: frames,
      selectedId: id,
      offset: scrollOffset.current,
      viewportWidth: rowWidth,
      contentWidth: contentWidth.current || frames.length * tabWidth,
      revealNeighbours,
    });
    const target =
      rawTarget === null ? null : quickTabScrollOffset(rawTarget, rowWidth, categories.length);
    if (target !== null) {
      aimHomeCategoryTabs(target);
      scrollOffset.current = target;
      scrollRef.current?.scrollTo({ x: target, animated: true });
    }
  };
  const revealActiveTab = useEffectEvent(() => revealTab(activeId, false));

  // External changes (e.g. returning to All) only make the selected tab visible.
  // Taps own the edge reveal; scrolling never updates React state.
  useEffect(() => {
    restorePosition(rowWidth, contentWidth.current);
    revealActiveTab();
  }, [activeId, categoryIds, rowWidth, tabWidth, restorePosition]);

  return (
    <View testID="quick-category-wave-surface" style={{ paddingTop: 8, marginBottom: -WAVE_HEIGHT }}>
      <Animated.View testID="quick-tab-background" pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, bottom: WAVE_HEIGHT - WAVE_JOIN_OVERLAP }, rowStyle]}>
        <CategoryRowGradient scrollY={scroll} />
      </Animated.View>
      <ScrollView
        testID="quick-tab-strip"
        ref={scrollRef}
        horizontal
        // This nested strip owns its exact wave height. iOS must not add a
        // safe-area/content inset below the decorative bottom edge.
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        style={{ flexGrow: 0 }}
        showsHorizontalScrollIndicator={false}
        scrollEnabled={canScroll}
        snapToInterval={tabWidth}
        decelerationRate="fast"
        onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
        contentOffset={initialOffset}
        onContentSizeChange={(width) => {
          contentWidth.current = width;
          restorePosition(rowWidth, width);
          revealActiveTab();
        }}
        onScroll={(event) => {
          const x = event.nativeEvent.contentOffset.x;
          scrollOffset.current = x;
          recordCategoryTabOffset(position, x);
        }}
        onScrollBeginDrag={() => {
          position.target = null;
        }}
        scrollEventThrottle={16}
        bounces={false}
        directionalLockEnabled
        contentContainerClassName="items-end"
      >
        <WaveTrack width={categories.length * tabWidth} period={wavePeriod} tint={bottomTint} scroll={scroll} />
        <Animated.View
          pointerEvents="none"
          testID="quick-tab-selection"
          style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, width: tabWidth, zIndex: 1 }, indicatorStyle]}
        >
          <ActiveBurst width={tabWidth} light={light} scroll={scroll} />
          <View style={{ position: 'absolute', left: 0, bottom: 0 }}>
            <WaveSegment width={tabWidth} period={wavePeriod} color={light ? '#101C10' : '#FFFFFF'} />
            {/* Pink on the white row (the resting wave would vanish or read as ink). */}
            <ShowOnScroll scroll={scroll}><WaveSegment width={tabWidth} period={wavePeriod} color={SCROLLED_ACTIVE} /></ShowOnScroll>
          </View>
        </Animated.View>
        {categories.map((category, index) => {
          const tab = tabs.find((item) => item.id === category.id);
          const isGrocery =
            !!tab &&
            (tab.contentKey === 'grocery' ||
              ['grocery', 'groceries'].includes(tab.name.trim().toLowerCase()));
          const { imageUrl } =
            category.id === ALL_TAB.id
              ? { imageUrl: allImage || undefined }
              : quickCategoryArtwork({
                  tabImage: tab?.imageUrl,
                  isGrocery,
                  groceryImage,
                  festivalImage: tab?.festival?.headerImageUri ?? undefined,
                });
          const selected = category.id === activeId;
          return (
            <Pressable
              key={category.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={translateCopy(category.label)}
              onPressIn={() => {
                if (!selected) onPrepare?.(category.id);
              }}
              onPress={() => {
                indicatorX.value = withTiming(index * tabWidth, SLIDE);
                revealTab(category.id, true);
                onSelect(category.id);
              }}
              className="items-center"
              style={{ width: tabWidth, zIndex: 2, paddingBottom: WAVE_HEIGHT + 4 }}
            >
              {!selected && <IconTile width={tabWidth} light={light} />}
              {/* The picked icon pops up out of its glow, a touch larger. Always
                  the same transform shape: NativeWind's style layer crashes when
                  a transform switches between a list and undefined on tap. */}
              <View style={{ height: BURST_HEIGHT, paddingTop: ICON_CENTER - QUICK_TAB_ICON_DP / 2, transform: [{ translateY: selected ? -4.5 : 0 }, { scale: selected ? 1.25 : 1 }] }}>
                <QuickTabIcon uri={imageUrl} icon={category.icon} />
              </View>
              <Animated.Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                className="text-[12px] leading-[16px]"
                style={[selected ? activeLabelStyle : inactiveLabelStyle, { opacity: selected ? 1 : 0.8 }]}
              >
                <Text style={{ fontWeight: selected ? '800' : '600' }}><CatalogueName entity="home_tab" id={category.id} name={category.label} /></Text>
              </Animated.Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});
