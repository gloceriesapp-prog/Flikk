import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ViewToken } from 'react-native';
import { imageWarmQueue } from './imageWarmService';
import { ImageRequestPriorityContext } from './ImageRequestPriority';
import { imageLookaheadRange } from './imageLoadingPolicy';

export function upcomingImageUrls<T>(items: readonly T[], from: number, count: number, imagesFor: (item: T) => readonly (string | undefined)[]) {
  return items.slice(Math.max(0, from), Math.max(0, from) + count).flatMap(item => imagesFor(item)).filter(Boolean).slice(0, 16);
}
const VIEWABILITY = { itemVisiblePercentThreshold: 1 };

// Runs on viewability boundaries, never on every scroll frame. No timers or
// catalogue-wide effects; one scope owns only the current look-ahead window.
export function useImageLookahead<T>(items: readonly T[], imagesFor: (item: T) => readonly (string | undefined)[], initialVisible: number, ahead: number) {
  const parentPriority = useContext(ImageRequestPriorityContext);
  const enabled = parentPriority !== 'low';
  const [owner] = useState(() => Symbol('image-window'));
  const last = useRef(initialVisible - 1);
  const [startedAt] = useState(() => Date.now());
  const travel = useRef({ first: 0, time: startedAt });
  const range = useRef({ from: initialVisible, count: ahead, backwards: false });
  const latest = useRef({ items, imagesFor, enabled, ahead });
  const [visibleIndices, setVisibleIndices] = useState<ReadonlySet<number>>(() => new Set(Array.from({ length: initialVisible }, (_, i) => i)));
  useLayoutEffect(() => {
    latest.current = { items, imagesFor, enabled, ahead };
    if (enabled) {
      const window = range.current;
      const urls = upcomingImageUrls(items, window.from, window.count, imagesFor);
      imageWarmQueue.setWindow(owner, window.backwards ? urls.reverse() : urls);
    }
    else imageWarmQueue.release(owner);
  }, [items, imagesFor, enabled, ahead, owner]);
  useEffect(() => () => imageWarmQueue.release(owner), [owner]);
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const indices = viewableItems.flatMap(token => token.isViewable && token.index != null ? [token.index] : []);
    setVisibleIndices(previous => previous.size === indices.length && indices.every(i => previous.has(i)) ? previous : new Set(indices));
    if (!indices.length) return;
    last.current = Math.max(...indices);
    const current = latest.current;
    const first = Math.min(...indices), now = Date.now();
    const window = imageLookaheadRange(first, last.current, travel.current, now, current.ahead);
    range.current = window;
    travel.current = { first, time: now };
    const urls = upcomingImageUrls(current.items, window.from, window.count, current.imagesFor);
    if (current.enabled) imageWarmQueue.setWindow(owner, window.backwards ? urls.reverse() : urls);
  }, [owner]);
  return { visibleIndices, onViewableItemsChanged, viewabilityConfig: VIEWABILITY, parentPriority };
}

// Galleries warm only their next adjacent photos, not every extra image.
export function useAdjacentImagePreload(uris: readonly string[]) {
  const priority = useContext(ImageRequestPriorityContext);
  const [owner] = useState(() => Symbol('adjacent-images'));
  const first = uris[0] ?? '';
  const second = uris[1] ?? '';
  const key = second ? `${first}\0${second}` : first;
  useEffect(() => {
    if (!key || priority === 'low') {
      imageWarmQueue.release(owner);
      return;
    }
    imageWarmQueue.setWindow(owner, second ? [first, second] : [first], 0);
    return () => imageWarmQueue.release(owner);
  }, [key, first, second, priority, owner]);
}
