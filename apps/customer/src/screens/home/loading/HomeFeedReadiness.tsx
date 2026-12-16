import { HomeTabSkeleton } from './HomeTabSkeleton';
import { isInitialHomeQuery, rememberHomeScreen, reuseHomeScreen } from './homeReadinessCache';
import Animated, { FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQueryClient, notifyManager } from '@tanstack/react-query';
import { IconBounceLoader, LOADER_BACKGROUND } from '../../../components/loading/IconBounceLoader';
import { ScreenImageReadinessContext } from '../../../components/loading/ScreenImageReadiness';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';

export const HOME_DATA_WAIT_MS = 10_000;
export const HOME_IMAGE_WAIT_MS = 2_000;
/** Mount the feed beneath its loading cover so requests and native images can
 * finish. Never wait for offscreen pages, prefetches or cached background refresh.
 */
export function HomeFeedReadiness({ children, top = 0, scopeKey, startup = false, onReady }: {
  children: (ready: boolean, onLayout: () => void) => ReactNode;
  top?: number;
  startup?: boolean;
  onReady?: () => void;
  scopeKey: string;
}) {
  useLanguageRender();
  const client = useQueryClient();
  const cache = client.getQueryCache();
  const [ready, setReady] = useState(() => reuseHomeScreen(scopeKey, cache));
  const subscribe = useCallback((notify: () => void) => ready ? () => {} : cache.subscribe(notifyManager.batchCalls(notify)), [cache, ready]);
  const snapshot = useCallback(() => ready ? 0 : cache.getAll().filter(query => isInitialHomeQuery(query) && query.state.status === 'pending').length, [cache, ready]);
  const pendingQueries = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => { if (ready) onReady?.(); }, [ready, onReady]);
  const [laidOut, setLaidOut] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [pendingImages, setPendingImages] = useState(0);
  const finished = useRef(ready);
  const imageWaitStarted = useRef<number | null>(null);
  const mounted = useRef(true);
  const images = useRef(new Set<string>());
  const waiting = useRef(new Set<string>());
  const onLayout = useCallback(() => setLaidOut(true), []);
  useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const register = useCallback((uri: string) => {
    if (finished.current || images.current.has(uri) || images.current.size >= 12) return () => {};
    images.current.add(uri);
    waiting.current.add(uri);
    setPendingImages(waiting.current.size);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      waiting.current.delete(uri);
      if (mounted.current && !finished.current) setPendingImages(waiting.current.size);
    };
  }, []);
  const finish = useCallback(() => {
    if (!mounted.current || snapshot() > 0) return;
    finished.current = true;
    rememberHomeScreen(scopeKey, cache);
    setReady(true);
  }, [snapshot, scopeKey, cache]);

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => setTimedOut(true), HOME_DATA_WAIT_MS);
    return () => clearTimeout(timer);
  }, [ready, attempt]);
  useEffect(() => {
    if (ready) return;
    if (!laidOut || pendingQueries > 0) { imageWaitStarted.current = null; return; }
    imageWaitStarted.current ??= Date.now();
    // A failed/slow photo keeps its own placeholder; it cannot hold the whole
    // screen indefinitely. This is a maximum wait, not a minimum splash delay.
    if (pendingImages > 0) {
      const remaining = Math.max(0, HOME_IMAGE_WAIT_MS - (Date.now() - imageWaitStarted.current));
      const timer = setTimeout(finish, remaining);
      return () => clearTimeout(timer);
    }
    let second: number | undefined;
    const first = requestAnimationFrame(() => { second = requestAnimationFrame(finish); });
    return () => { cancelAnimationFrame(first); if (second !== undefined) cancelAnimationFrame(second); };
  }, [ready, laidOut, pendingQueries, pendingImages, finish]);

  const retry = () => {
    setTimedOut(false);
    setAttempt(value => value + 1);
    const filters = { predicate: isInitialHomeQuery, type: 'active' as const };
    void client.cancelQueries(filters).then(() => client.refetchQueries(filters));
  };
  return <ScreenImageReadinessContext.Provider value={register}>
    <View style={styles.root}>
      {children(ready, onLayout)}
      {!ready && <Animated.View exiting={FadeOut.duration(160).reduceMotion(ReduceMotion.System)} testID="home-readiness-cover" style={[styles.cover, { top, backgroundColor: startup ? LOADER_BACKGROUND : '#FFFFFF' }]}>
        {timedOut ? <View style={styles.retry}>
          <Text className="text-center text-[18px] font-semibold text-ink">{translateCopy('Taking longer than usual')}</Text>
          <Text className="text-center text-[14px] text-ink/60">{translateCopy('Check your connection and try again.')}</Text>
          <Pressable accessibilityRole="button" onPress={retry} className="rounded-xl bg-[#155DFC] px-6 py-3">
            <Text className="font-semibold text-white">{translateCopy('Retry')}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => { finished.current = true; setReady(true); }} style={{ padding: 12 }}>
            <Text className="font-semibold text-[#155DFC]">{translateCopy('Show available content')}</Text>
          </Pressable>
        </View> : startup ? <IconBounceLoader testID="home-startup-loading" style={styles.root} label={translateCopy('Loading home products')} />
          : <HomeTabSkeleton testID="home-tab-loading" label={translateCopy('Loading home products')} />}
      </Animated.View>}
    </View>
  </ScreenImageReadinessContext.Provider>;
}
const styles = StyleSheet.create({
  root: { flex: 1 },
  cover: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: LOADER_BACKGROUND, zIndex: 2 },
  retry: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 24 },
});
