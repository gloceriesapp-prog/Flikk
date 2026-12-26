import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { HIDDEN_TILES } from '../app-tiles/appTiles';
import { CatalogueName } from '../../../features/language/content/useCatalogueName';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
// Home's header category row: picture + label per tab, All first. Tapping a
// tab swaps the Home body to that category in place (HomeScreen.tsx) instead
// of opening a page. Pictures reuse the Quick categories artwork rules.

import {
  memo,
  useCallback,
  useContext,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useCopyImage } from '../../../api/appConfig';
import { QuickTabIcon } from '../quick-tab-icons/QuickTabIcon';
import {
  quickTabWidth,
  quickTabScrollOffset,
  QUICK_TAB_VISIBLE_COUNT,
  ANDROID_QUICK_TAB,
} from '../quick-tab-icons/policy';
import { ALL_TAB, buildHeaderCategories } from '../data/categoryTabs';
import { useHomeTabs } from '../data/useHomeTabs';
import { GROCERY_QUICK_CATEGORY_IMAGE, quickCategoryArtwork } from '../quick-categories/data';
import {QuickCategoryTabSurface} from './QuickCategoryTabSurface';
import { useHeaderIsLight, useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { HomeHeaderHeightContext } from '../top-header/homeHeaderLayout';
import {
  aimHomeCategoryTabs,
  categoryTabRestoreOffset,
  categoryTabScrollTarget,
  homeCategoryTabPosition as position,
  recordCategoryTabOffset,
} from './categoryTabScroll';

// Once delivery details leave the screen, fold the artwork into a compact
// label-only strip. Keep the same mounted tabs and horizontal scroll position.
export const evenTabWidth = quickTabWidth;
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
  const headerHeight = useContext(HomeHeaderHeightContext);
  // Dark labels and icons on a light (pastel) header, white on a dark one.
  const headerIsLight = useHeaderIsLight();
  const emeraldNight = useHomeHeaderThemeStore(state => state.homeVideoVisible);
  const light = headerIsLight || emeraldNight;
  const labelColor = light ? '#101C10' : '#FFFFFF';
  const collapse = useDerivedValue(() =>
    Math.max(0, Math.min(1, ((scrollY?.value ?? 0) - headerHeight) / 80)),
  );
  const android = Platform.OS === 'android';
  const iconArea = android ? ANDROID_QUICK_TAB.iconArea : 50;
  const iconTop = android ? ANDROID_QUICK_TAB.iconTop : 14;
  const iconStyle = useAnimatedStyle(() => ({
    height: iconArea * (1 - collapse.value),
    paddingTop: iconTop * (1 - collapse.value),
    opacity: Math.max(0, 1 - collapse.value * 2),
    transform: [{ translateY: -8 * collapse.value }],
  }));
  const labelSpacing = useAnimatedStyle(() => ({
    paddingTop: 14 * collapse.value,
    paddingBottom: 2 * collapse.value,
  }));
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
  // Meat is a quick tab unless the Meat & Seafood header tile is showing.
  const categories = buildHeaderCategories(HIDDEN_TILES.has('meat') ? tabs : tabs.filter(tab => tab.contentKey !== 'meat'));
  const [rowWidth, setRowWidth] = useState(0);
  const window = useWindowDimensions();
  const viewportWidth = rowWidth || window.width;
  const tabWidth = quickTabWidth(viewportWidth, categories.length) ?? 72;
  const canScroll = categories.length > QUICK_TAB_VISIBLE_COUNT;
  const activeIndex = Math.max(
    0,
    categories.findIndex((category) => category.id === activeId),
  );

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
    <View testID="quick-category-surface" style={{paddingTop:0,borderWidth:0,shadowOpacity:0,elevation:0}}>
      <ScrollView
        testID="quick-tab-strip"
        ref={scrollRef}
        horizontal
        // Keep the close card spacing free of native content insets.
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        style={{ flexGrow: 0, borderWidth: 0, shadowOpacity: 0, elevation: 0 }}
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
          {categories.map(category=><View key={category.id} style={{width:tabWidth}}><QuickCategoryTabSurface width={tabWidth} light={light}/></View>)}
        </View>
        <Animated.View
          pointerEvents="none"
          testID="quick-tab-selection"
          style={{ position: 'absolute', left: activeIndex * tabWidth, top: 0, bottom: 0, width: tabWidth, zIndex: 1 }}
        >
          <QuickCategoryTabSurface width={tabWidth} selected light={light}/>
        </Animated.View>
        {categories.map((category) => {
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
                revealTab(category.id, true);
                onSelect(category.id);
              }}
              className="items-center"
              // On Android the tile ends one gap short of its slot, so the content does too.
              style={{ width: tabWidth, zIndex: 2, paddingBottom: 5, paddingRight: android ? ANDROID_QUICK_TAB.gap : 0 }}
            >
              <Animated.View testID={`quick-tab-icon-${category.id}`} style={[{ overflow: 'hidden' }, iconStyle]}>
                <QuickTabIcon uri={imageUrl} icon={category.icon} color={labelColor} />
              </Animated.View>
              <Animated.View style={labelSpacing}>
              <Animated.Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                // The tile has a fixed width; very large system text stays inside it.
                maxFontSizeMultiplier={android ? 1.2 : undefined}
                className="text-[11px] leading-[15px]"
                style={{color:labelColor,opacity:selected?1:0.85}}
              >
                <Text style={{ fontWeight: selected ? '700' : '500' }}>{translateCopy(category.label)}</Text>
              </Animated.Text>
              </Animated.View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
});
