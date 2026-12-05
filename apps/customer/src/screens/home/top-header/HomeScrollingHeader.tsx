/** @jsxImportSource react */
import { useContext } from 'react';
import { type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { TopHeaderScrollContext } from './topHeaderScroll';
import { useHeaderTint } from '../header-theme/homeHeaderTheme';
import { homeHeaderTranslation } from './homeHeaderLayout';
import { AppTopHeader } from './AppTopHeader';

// Mode, delivery and location scroll away; search/categories share the list's
// sticky row. The list reserves this header's measured height. Translating it out keeps
// the scroll viewport fixed; shrinking a sibling of the list causes Android
// to adjust its offset and can reopen the delivery/mode rows mid-scroll.
export function HomeScrollingHeader({ top, height, onLayout }: {
  top: number; height: number; onLayout: (event: LayoutChangeEvent) => void;
}) {
  const scroll = useContext(TopHeaderScrollContext);
  const deep = useHeaderTint(true);
  const statusStyle = useAnimatedStyle(() => ({ backgroundColor: deep.value }));
  const movingStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: homeHeaderTranslation(scroll?.value ?? 0, height) }],
  }));
  // Keep native layout stable: a zero-height clipping window can retain stale
  // clipping after Android Fabric restores the translated content. Both native
  // wrappers pass empty-space taps through, so the pinned search stays usable.
  return <>
    <Animated.View testID="home-status-strip" pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: top, zIndex: 31 }, statusStyle]} />
    <Animated.View testID="home-header-window" collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', top, left: 0, right: 0, height: height || undefined, overflow: 'hidden', zIndex: 30 }}>
      <Animated.View testID="home-moving-header" collapsable={false} pointerEvents="box-none" onLayout={onLayout} style={movingStyle}>
        <AppTopHeader scrollWithPage />
      </Animated.View>
    </Animated.View>
  </>;
}
