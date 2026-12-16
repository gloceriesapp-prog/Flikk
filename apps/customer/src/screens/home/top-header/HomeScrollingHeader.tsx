import { useRoute } from '@react-navigation/native';
import { EmeraldNightBackground } from './EmeraldNightBackground';
/** @jsxImportSource react */
import { useContext } from 'react';
import { type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { TopHeaderScrollContext } from './topHeaderScroll';
import { HOME_HEADER_COLOR, fadeProgress, useHeaderTint, useHomeHeaderThemeStore } from '../header-theme/homeHeaderTheme';
import { homeHeaderTranslation } from './homeHeaderLayout';
import { AppTopHeader } from './AppTopHeader';

// Delivery and location scroll away; search/categories share the list's
// sticky row. The list reserves this header's measured height. Translating it out keeps
// the scroll viewport fixed; shrinking a sibling of the list causes Android
// to adjust its offset and can reopen the delivery row mid-scroll.
export function HomeScrollingHeader({ top, height, onLayout }: {
  top: number; height: number; onLayout: (event: LayoutChangeEvent) => void;
}) {
  const videoEnabled = useHomeHeaderThemeStore(state => state.homeVideoVisible);
  const homeVideo = useRoute().name === 'Home' && videoEnabled;
  const scroll = useContext(TopHeaderScrollContext);
  const tint = useHeaderTint();
  // The status bar strip stays the header green on every tab (it was see-through
  // on tabs without the night background, so white showed through).
  const statusStyle = useAnimatedStyle(() => ({ backgroundColor: homeVideo ? HOME_HEADER_COLOR : tint.value }));
  const videoStyle = useAnimatedStyle(() => ({
    opacity: 1 - fadeProgress(scroll?.value ?? 0),
    transform: [{ translateY: -Math.min(top + (height || 100), Math.max(0, scroll?.value ?? 0)) }],
  }));
  const movingStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: homeHeaderTranslation(scroll?.value ?? 0, height) }],
  }));
  // Keep native layout stable: a zero-height clipping window can retain stale
  // clipping after Android Fabric restores the translated content. Both native
  // wrappers pass empty-space taps through, so the pinned search stays usable.
  return <>
    {homeVideo && <Animated.View testID="home-emerald-header-background" pointerEvents="none" style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: top + (height || 100), overflow: 'hidden', zIndex: 29, backgroundColor: HOME_HEADER_COLOR }, videoStyle]}>
      <EmeraldNightBackground height={top + (height || 100)} />
    </Animated.View>}
    <Animated.View testID="home-status-strip" pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: top, zIndex: 31 }, statusStyle]} />
    <Animated.View testID="home-header-window" collapsable={false} pointerEvents="box-none" style={{ position: 'absolute', top, left: 0, right: 0, height: height || undefined, overflow: 'hidden', zIndex: 30 }}>
      <Animated.View testID="home-moving-header" collapsable={false} pointerEvents="box-none" onLayout={onLayout} style={movingStyle}>
        <AppTopHeader scrollWithPage videoBackground={homeVideo} />
      </Animated.View>
    </Animated.View>
  </>;
}
