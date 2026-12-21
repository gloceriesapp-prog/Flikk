import { createContext, useContext, useState } from 'react';
import { runOnJS, useAnimatedReaction, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { TopHeaderScrollContext } from '../top-header/topHeaderScroll';

// Noon-style header: the tiles stay pinned at full size while the delivery
// row slides up under them; once it's gone they shrink into pills of the same
// width, and only open again back near the top. The gap stops flicker.
const EXPAND_AT = 12;

export function tileStripTarget(offset: number, collapsed: boolean, collapseAt: number): boolean {
  'worklet';
  if (offset >= collapseAt) return true;
  if (offset < EXPAND_AT) return false;
  return collapsed;
}

// progress: 0 = full tiles, 1 = pills; pinFor: scroll the tiles hold still for.
export const TileCollapseContext = createContext<{ progress: SharedValue<number>; pinFor: number } | null>(null);
export const useTileCollapseContext = () => useContext(TileCollapseContext);

// Animates on crossing, not per pixel.
export function useTileCollapse(collapseAt: number) {
  const scroll = useContext(TopHeaderScrollContext);
  const collapsed = useSharedValue(false);
  const progress = useSharedValue(0);
  useAnimatedReaction(() => scroll?.value ?? 0, (offset) => {
    const next = tileStripTarget(offset, collapsed.value, collapseAt);
    if (next === collapsed.value) return;
    collapsed.value = next;
    progress.value = withTiming(next ? 1 : 0, { duration: 220 });
  }, [scroll, collapseAt]);
  return progress;
}

// JS-side flag for what must not run on the UI thread (taps, accessibility).
export function useTilesCollapsed(progress: SharedValue<number> | undefined) {
  const [collapsed, setCollapsed] = useState(false);
  useAnimatedReaction(() => (progress?.value ?? 0) > 0.5, (next, previous) => {
    if (next !== previous) runOnJS(setCollapsed)(next);
  }, [progress]);
  return collapsed;
}
