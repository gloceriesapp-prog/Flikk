import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useNetInfo } from '@react-native-community/netinfo';
import { useLocationStore } from '../../../store/useLocationStore';
import { sameDeliveryCoordinates } from '../../../location/browseScope';
import { imageWarmQueue } from '../../../components/media/imageWarmService';
import { useHomeContent } from '../content/useHomeContent';
import { useNearbyStores } from '../nearby-stores/useNearbyStores';
import { warmInventoryPreviews, type PreviewTab } from './inventoryQuery';

// Show cached shelves immediately; warm a small likely-next window, never
// all tabs x all shops. User intent shares the visible query's in-flight work.
export function useWarmHomeBrowse(enabled: boolean) {
  const client = useQueryClient();
  const location = useLocationStore(state => state.location);
  const content = useHomeContent();
  const nearby = useNearbyStores();
  const network = useNetInfo();
  const expensive = network.type === 'cellular' || network.details?.isConnectionExpensive === true;
  const speculative = network.isConnected === true && network.isInternetReachable !== false && !expensive && network.type !== 'unknown';
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  const imageOwner = useRef(Symbol('next-home-category'));
  const imageTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const warmState = useRef({ active: true, generation: 0 });
  const latitude = location?.latitude;
  const longitude = location?.longitude;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    const owner = imageOwner.current;
    const state = warmState.current;
    state.generation++;
    state.active = true;
    return () => { state.active = false; clearTimeout(imageTimer.current); imageWarmQueue.release(owner); };
  }, [client, warmState]);
  const storesKey = JSON.stringify(nearby.data.slice(0, 2).map(store => store.id));
  const tabsKey = JSON.stringify(content.data?.filter(row => row.content.enabled && !row.tabKey.startsWith('custom-')).slice(0, 2).map(row => row.tabKey) ?? []);
  const hasContent = Boolean(content.data);
  useEffect(() => {
    if (!enabled || !foreground || !speculative || latitude === undefined || longitude === undefined || !hasContent) return;
    const storeIds: string[] = JSON.parse(storesKey);
    const tabs: PreviewTab[] = JSON.parse(tabsKey);
    let stopped = false;
    const timer = setTimeout(() => {
      void warmInventoryPreviews(client, storeIds, tabs, () => stopped, { includeLegacy: tabs.length === 0 });
    }, 1500 + Math.random() * 500);
    return () => { stopped = true; clearTimeout(timer); };
  }, [client, enabled, foreground, speculative, latitude, longitude, storesKey, tabsKey, hasContent]);

  return useCallback((tab: PreviewTab) => {
    if (!foreground || !onlineManager.isOnline() || !location || !content.data?.some(row => row.tabKey === tab && row.content.enabled)) return;
    const state = warmState.current;
    const ticket = ++state.generation;
    const stopped = () => !state.active || state.generation !== ticket || (AppState.currentState != null && AppState.currentState !== 'active') ||
      !sameDeliveryCoordinates(useLocationStore.getState().location, location);
    clearTimeout(imageTimer.current);
    imageWarmQueue.release(imageOwner.current);
    const photos = new Set<string>();
    void warmInventoryPreviews(client, JSON.parse(storesKey), [tab], stopped, {
      includeLegacy: false, maxRequests: expensive ? 1 : 2,
      // Only warm the first screen's main photos on an unmetered connection.
      onProducts: products => {
        if (!speculative || stopped()) return;
        products.slice(0, 6).forEach(product => { if (product.image_url && photos.size < 8) photos.add(product.image_url); });
        imageWarmQueue.setWindow(imageOwner.current, [...photos], 0);
        clearTimeout(imageTimer.current);
        imageTimer.current = setTimeout(() => imageWarmQueue.release(imageOwner.current), 15_000);
      },
    });
  }, [client, foreground, location, content.data, storesKey, expensive, speculative, warmState]);
}
