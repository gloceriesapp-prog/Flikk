import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { useCatalogueName } from '../../../features/language/content/useCatalogueName';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
// Home's header category row: picture + label per tab, All first. Tapping a
// tab swaps the Home body to that category in place (HomeScreen.tsx) instead
// of opening a page. Pictures reuse the Quick categories artwork rules.

import { memo, useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, interpolateColor, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useCopyImage } from '../../../api/appConfig';
import { AppIcon } from '../../../components/AppIcon';
import { AppImage } from '../../../components/AppImage';
import { colors } from '../../../theme/tokens';
import { ALL_TAB, buildHeaderCategories } from '../data/categoryTabs';
import { useHomeTabs } from '../data/useHomeTabs';
import { GROCERY_QUICK_CATEGORY_IMAGE, quickCategoryArtwork } from '../quick-categories/data';
import { fadeProgress, useHeaderTint, useTintToWhite } from '../header-theme/homeHeaderTheme';
import { isUdupiTab } from '../mode-switch/useHomeModeStore';
import { SelectedTabShape, TAB_RADIUS } from './SelectedTabShape';
import { aimHomeCategoryTabs, categoryTabRestoreOffset, categoryTabScrollTarget, homeCategoryTabPosition as position, recordCategoryTabOffset } from './categoryTabScroll';

// Folder-tab look: every tab is a soft card (a pale wash of the header
// colour) with a rounded top; the picked one is white and flares into the
// white page below (SelectedTabShape).
const GAP = 3;
// Narrowest a tab may get when the row is shared out evenly.
const MIN_TAB_WIDTH = 70;

// Few enough tabs to fit: split the full row width evenly between them (no
// leftover space after the last). Too many: undefined, each tab keeps its
// own width and the row scrolls.
export function evenTabWidth(rowWidth: number, count: number): number | undefined {
  if (!rowWidth || !count) return undefined;
  const width = Math.floor((rowWidth - GAP * (count - 1)) / count);
  return width >= MIN_TAB_WIDTH ? width : undefined;
}
// Rounded top, straight foot; the picked tab's flare sweeps over the foot of
// its neighbours.
const SOFT_SHAPE = { borderTopLeftRadius: TAB_RADIUS, borderTopRightRadius: TAB_RADIUS };

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Retain both surfaces so rapid taps interrupt a UI-thread fade rather than
// unmounting the curve. Measurements are only needed for scrolling the row.
function CategoryTab({ id, selectedId, flushLeft, softStyle, children, style, ...props }: PressableProps & {
  id: string; selectedId: SharedValue<string>; flushLeft: boolean;
  softStyle: ReturnType<typeof useAnimatedStyle<{ backgroundColor: string }>>; style: StyleProp<ViewStyle>; children: ReactNode;
}) {
  const progress = useDerivedValue(() => withTiming(selectedId.value === id ? 1 : 0, {
    duration: 170, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System,
  }));
  const layerStyle = useAnimatedStyle(() => ({ zIndex: selectedId.value === id ? 1 : 0 }));
  const selectedStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const idleStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));
  return <AnimatedPressable {...props} style={[style, layerStyle]}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, SOFT_SHAPE, softStyle, idleStyle]} />
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, selectedStyle]}>
      <SelectedTabShape flushLeft={flushLeft} />
    </Animated.View>
    {children}
  </AnimatedPressable>;
}

// The row wears the header colour (header-theme/) and whitens with scrollY.
export const HomeCategoryTabs = memo(function HomeCategoryTabs({ activeId, onSelect, onPrepare, scrollY }: {
  activeId: string;
  onSelect: (id: string) => void;
  onPrepare?: (id: string) => void;
  scrollY?: SharedValue<number>;
}) {
  useLanguageRender();
  const selectedId = useSharedValue(activeId);
  useLayoutEffect(() => { selectedId.value = activeId; }, [activeId, selectedId]);
  const restingScroll = useSharedValue(0);
  const scroll = scrollY ?? restingScroll;
  const tint = useHeaderTint();
  const rowStyle = useTintToWhite(scroll, tint);
  // Only the background is translucent; artwork and labels stay legible.
  const softStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(fadeProgress(scroll.value), [0, 1], ['rgba(255,255,255,0.60)', 'rgba(241,242,244,0.40)']),
  }));
  // Keep the selected card white after scrolling too. The accent bar and
  // label distinguish it when the surrounding header becomes white.
  const accentStyle = useAnimatedStyle(() => ({ opacity: fadeProgress(scroll.value), backgroundColor: tint.value }));
  const activeLabelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(fadeProgress(scroll.value), [0, 1], [colors.ink, tint.value]),
  }));
  const { data: allTabs = [] } = useHomeTabs();
  // Udupi has its own switch at the top of Home.
  const tabs = allTabs.filter((tab) => !isUdupiTab(tab));
  const groceryImage = useCopyImage('home.quickCategories.groceryImageUrl', GROCERY_QUICK_CATEGORY_IMAGE);
  // Admin App content; blank keeps the basket icon.
  const allImage = useCopyImage('home.categoryTabs.allImageUrl', '');
  const scrollRef = useRef<ScrollView>(null);
  // Each tab is as wide as its label, so remember where each one landed.
  const tabFrames = useRef(new Map<string, { x: number; width: number }>());
  const [initialOffset] = useState(() => ({ x: position.target ?? position.offset, y: 0 }));
  const scrollOffset = useRef(initialOffset.x);
  const restorePending = useRef(true);
  const contentWidth = useRef(0);
  const categories = buildHeaderCategories(tabs);
  const [rowWidth, setRowWidth] = useState(0);
  const tabWidth = evenTabWidth(rowWidth, categories.length);

  const restorePosition = useCallback((viewport: number, content: number) => {
    if (!restorePending.current || viewport <= 0 || content <= 0) return;
    restorePending.current = false;
    const x = categoryTabRestoreOffset(position, viewport, content);
    position.offset = x;
    position.target = x > 0 ? x : null;
    scrollOffset.current = x;
    // A replacement feed starts already at the final offset; do not animate
    // from All again or replay an unfinished animation from the old feed.
    scrollRef.current?.scrollTo({ x, animated: false });
  }, []);

  const categoryIds = categories.map(category => category.id).join('|');
  const revealTab = (id: string, revealNeighbours: boolean) => {
    if (tabWidth || !rowWidth) return;
    const ids = categoryIds.split('|');
    const frames = ids.flatMap(key => {
      const frame = tabFrames.current.get(key);
      return frame ? [{ id: key, ...frame }] : [];
    });
    if (frames.length !== ids.length) return;
    const target = categoryTabScrollTarget({ tabs: frames, selectedId: id,
      offset: scrollOffset.current, viewportWidth: rowWidth,
      contentWidth: contentWidth.current || Math.max(...frames.map(frame => frame.x + frame.width)) + 12,
      revealNeighbours });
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
    <Animated.View className="pt-2" style={rowStyle}>
      <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} scrollEnabled={!tabWidth}
        onLayout={(event) => setRowWidth(event.nativeEvent.layout.width)}
        contentOffset={initialOffset}
        onContentSizeChange={(width) => { contentWidth.current = width; restorePosition(rowWidth, width); }}
        onScroll={(event) => {
          const x = event.nativeEvent.contentOffset.x;
          scrollOffset.current = x;
          recordCategoryTabOffset(position, x);
        }}
        onScrollBeginDrag={() => { position.target = null; }}
        scrollEventThrottle={16} bounces={false} directionalLockEnabled
        contentContainerClassName={`items-end ${tabWidth ? '' : 'pr-3'}`} contentContainerStyle={{ gap: GAP }}>
        {categories.map((category, index) => {
          const tab = tabs.find((item) => item.id === category.id);
          const isGrocery = !!tab && (tab.contentKey === 'grocery' || ['grocery', 'groceries'].includes(tab.name.trim().toLowerCase()));
          const { imageUrl } = category.id === ALL_TAB.id ? { imageUrl: allImage || undefined } : quickCategoryArtwork({
            tabImage: tab?.imageUrl,
            isGrocery,
            groceryImage,
            festivalImage: tab?.festival?.headerImageUri ?? undefined,
          });
          const selected = category.id === activeId;
          return (
            <CategoryTab
              id={category.id} selectedId={selectedId} flushLeft={index === 0} softStyle={softStyle}
              key={category.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={translateCopy(category.label)}
              onPressIn={() => { if (!selected) onPrepare?.(category.id); }}
              onPress={() => { selectedId.value = category.id; revealTab(category.id, true); onSelect(category.id); }}
              onLayout={(event) => {
                const { x, width } = event.nativeEvent.layout;
                tabFrames.current.set(category.id, { x, width });
                if (index === categories.length - 1) revealTab(activeId, false);
              }}
              className={`items-center pb-2 pt-2 ${tabWidth ? 'px-1' : 'min-w-[70px] px-3'}`}
              style={{
                width: tabWidth,
                borderTopLeftRadius: TAB_RADIUS,
                borderTopRightRadius: TAB_RADIUS,
                overflow: 'visible',
              }}
            >
              {selected && <Animated.View pointerEvents="none" className="absolute bottom-0 left-3 right-3 h-[3px] rounded-t-full" style={accentStyle} />}
              <View className="h-[38px] w-[38px] items-center justify-center">
                {imageUrl ? (
                  <AppImage source={{ uri: imageUrl }} style={{ width: 38, height: 38 }} resizeMode="contain" accessible={false} />
                ) : (
                  <AppIcon icon={category.icon} size={26} color={colors.ink} />
                )}
              </View>
              <Animated.Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                // Same weight either way so the label never shifts width when picked.
                className={`mt-1 text-[13px] font-semibold leading-[17px] ${selected ? '' : 'text-ink/70'}`}
                style={selected ? activeLabelStyle : undefined}
              >
                <TabLabel id={category.id} label={category.label} />
              </Animated.Text>
            </CategoryTab>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
});

function TabLabel({ id, label }: { id: string; label: string }) {
  return <Text style={{ fontWeight: '600' }}>{useCatalogueName('home_tab', id, label)}</Text>;
}
