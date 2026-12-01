import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ViewToken } from 'react-native';
import { imageWarmQueue } from './imageWarmService';
import { ImageRequestPriorityContext } from './ImageRequestPriority';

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
  const latest = useRef({ items, imagesFor, enabled, ahead });
  const [visibleIndices, setVisibleIndices] = useState<ReadonlySet<number>>(() => new Set(Array.from({ length: initialVisible }, (_, i) => i)));
  useLayoutEffect(() => {
    latest.current = { items, imagesFor, enabled, ahead };
    if (enabled) imageWarmQueue.setWindow(owner, upcomingImageUrls(items, last.current + 1, ahead, imagesFor));
    else imageWarmQueue.release(owner);
  }, [items, imagesFor, enabled, ahead, owner]);
  useEffect(() => () => imageWarmQueue.release(owner), [owner]);
  const onViewableItemsChanged = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const indices = viewableItems.flatMap(token => token.isViewable && token.index != null ? [token.index] : []);
    setVisibleIndices(previous => previous.size === indices.length && indices.every(i => previous.has(i)) ? previous : new Set(indices));
    if (!indices.length) return;
    last.current = Math.max(...indices);
    const current = latest.current;
    if (current.enabled) imageWarmQueue.setWindow(owner, upcomingImageUrls(current.items, last.current + 1, current.ahead, current.imagesFor));
  }, [owner]);
  return { visibleIndices, onViewableItemsChanged, viewabilityConfig: VIEWABILITY, parentPriority };
}

// Galleries warm only their next adjacent photos, not every extra image.
export function useAdjacentImagePreload(uris: readonly string[]) {
  const priority = useContext(ImageRequestPriorityContext);
  const [owner] = useState(() => Symbol('adjacent-images'));
  const key = JSON.stringify(uris.slice(0, 2));
  useEffect(() => {
    if (priority !== 'low') imageWarmQueue.setWindow(owner, JSON.parse(key) as string[], 0);
    else imageWarmQueue.release(owner);
    return () => imageWarmQueue.release(owner);
  }, [key, priority, owner]);
}
