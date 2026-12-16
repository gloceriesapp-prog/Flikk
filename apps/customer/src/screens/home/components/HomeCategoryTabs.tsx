import { LocalizedText as Text } from '../../../features/language/LocalizedText';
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
  QUICK_TAB_VISIBLE_COUNT,
} from '../quick-tab-icons/policy';
import { ALL_TAB, buildHeaderCategories } from '../data/categoryTabs';
import { useHomeTabs } from '../data/useHomeTabs';
import { GROCERY_QUICK_CATEGORY_IMAGE, quickCategoryArtwork } from '../quick-categories/data';
import { HOME_HEADER_COLOR, useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { HOME_TAB_PALETTES, headerForegroundFor, paletteForHeaderColor } from '../header-theme/homeHeaderPalette';
import {QuickCategoryTabSurface} from './QuickCategoryTabSurface';
import {
  aimHomeCategoryTabs,
  categoryTabRestoreOffset,
  categoryTabScrollTarget,
  homeCategoryTabPosition as position,
  recordCategoryTabOffset,
} from './categoryTabScroll';

// One selected surface slides behind tightly spaced rounded cards. Icon
// enlargement, prefetch, tab selection and scroll restoration are unchanged.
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
}: {
  activeId: string;
  onSelect: (id: string) => void;
  onPrepare?: (id: string) => void;
  scrollY?: SharedValue<number>;
}) {
  useLanguageRender();
  const headerColor = useHomeHeaderThemeStore(state => state.color ?? HOME_HEADER_COLOR);
  const palette = paletteForHeaderColor(headerColor);
  const nightSky = palette === HOME_TAB_PALETTES.all;
  const activeBackground = nightSky ? '#D0DCD6' : palette.mid ?? palette.header;
  const surfaceColors = { background: nightSky ? '#B4C4BD' : palette.bottom, activeBackground };
  const { data: tabs = [] } = useHomeTabs();
  const groceryImage = useCopyImage(
    'home.quickCategories.groceryImageUrl',
    GROCERY_QUICK_CATEGORY_IMAGE,
  );
  // Admin App content; blank keeps the basket icon.
  const allImage = useCopyImage('home.categoryTabs.allImageUrl', '');
  const scrollRef = useRef<ScrollView>(null);
  // Five compact tabs plus a half-tab preview advertise horizontal scrolling.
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
    <View testID="quick-category-surface" style={{paddingTop:6}}>
      <ScrollView
        testID="quick-tab-strip"
        ref={scrollRef}
        horizontal
        // Keep the close card spacing free of native content insets.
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
        <View pointerEvents="none" style={{position:'absolute',left:0,top:0,bottom:0,flexDirection:'row'}}>
          {categories.map(category=><View key={category.id} style={{width:tabWidth}}><QuickCategoryTabSurface width={tabWidth} {...surfaceColors}/></View>)}
        </View>
        <Animated.View
          pointerEvents="none"
          testID="quick-tab-selection"
          style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, width: tabWidth, zIndex: 1 }, indicatorStyle]}
        >
          <QuickCategoryTabSurface width={tabWidth} selected {...surfaceColors}/>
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
              style={{ width: tabWidth, zIndex: 2, paddingBottom: 7 }}
            >
              <View testID={`quick-tab-icon-${category.id}`} style={{ height: 49, paddingTop: 11 }}>
                <QuickTabIcon uri={imageUrl} icon={category.icon} color={nightSky ? '#293D35' : undefined} />
              </View>
              <Animated.Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                className="text-[11px] leading-[15px]"
                style={{color:nightSky ? '#293D35' : headerForegroundFor(selected ? activeBackground : palette.bottom),opacity:selected?1:0.8}}
              >
                <Text style={{ fontWeight: selected ? '800' : '600' }}>{translateCopy(category.label)}</Text>
              </Animated.Text>
              {nightSky && selected && <View pointerEvents="none" style={{position:'absolute',bottom:0,width:26,height:2,borderTopLeftRadius:2,borderTopRightRadius:2,backgroundColor:'#586F63'}}/>}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});
