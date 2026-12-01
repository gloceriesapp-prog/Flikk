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
  // Shrink only this absolute overlay's hit area, never the list viewport.
  // Android can otherwise intercept search taps in the empty clipped window.
  const windowStyle = useAnimatedStyle(() => ({
    height: height > 0 ? Math.max(0, height + homeHeaderTranslation(scroll?.value ?? 0, height)) : undefined,
  }));
  return <>
    <Animated.View testID="home-status-strip" pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: top, zIndex: 31 }, statusStyle]} />
    <Animated.View testID="home-header-window" pointerEvents="box-none" style={[{ position: 'absolute', top, left: 0, right: 0, overflow: 'hidden', zIndex: 30 }, windowStyle]}>
      <Animated.View testID="home-moving-header" onLayout={onLayout} style={movingStyle}>
        <AppTopHeader scrollWithPage />
      </Animated.View>
    </Animated.View>
  </>;
}
