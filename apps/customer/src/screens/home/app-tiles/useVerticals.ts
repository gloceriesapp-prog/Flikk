import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import {
  DEFAULT_VERTICALS,
  findVertical,
  normalizeVerticals,
  type VerticalConfig,
  type VerticalHours,
  type VerticalId,
  type VerticalsResponse,
} from '../../../../../../packages/home-content/verticals.js';
import { apiRequest } from '../../../api/client';
import { DEFAULT_ORDERING_HOURS } from '../../../utils/operatingHours';

// Bumped to v2 so devices drop stale cached snapshots that had `puja.enabled: true`.
const STORAGE_KEY = 'gloceries:home-verticals:v2';

interface VerticalsState {
  verticals: VerticalConfig[];
  platformHours: VerticalHours;
  hydrated: boolean;
  setConfig: (next: VerticalsResponse) => void;
  markHydrated: () => void;
}

// Instant in-memory store seeded with bundled defaults so tile switching and
// non-hook readers (header palette, bottom nav, tile row) never wait or flash.
export const useVerticalsStore = create<VerticalsState>((set) => ({
  verticals: DEFAULT_VERTICALS,
  platformHours: DEFAULT_ORDERING_HOURS,
  hydrated: false,
  setConfig: (next) =>
    set({
      verticals: next.verticals,
      platformHours: next.platformHours,
      hydrated: true,
    }),
  markHydrated: () => set((state) => (state.hydrated ? state : { hydrated: true })),
}));

function parseHours(raw: unknown): VerticalHours {
  if (!raw || typeof raw !== 'object') return DEFAULT_ORDERING_HOURS;
  const opens = Number((raw as { opensMinute?: unknown }).opensMinute);
  const closes = Number((raw as { closesMinute?: unknown }).closesMinute);
  if (!Number.isInteger(opens) || !Number.isInteger(closes) || opens < 0 || opens >= closes || closes > 1440) {
    return DEFAULT_ORDERING_HOURS;
  }
  return { opensMinute: opens, closesMinute: closes };
}

export function parseVerticalsResponse(data: unknown): VerticalsResponse {
  if (!data || typeof data !== 'object') {
    return { verticals: DEFAULT_VERTICALS, platformHours: DEFAULT_ORDERING_HOURS };
  }
  const obj = data as { verticals?: unknown; platformHours?: unknown };
  return {
    verticals: normalizeVerticals(obj.verticals),
    platformHours: parseHours(obj.platformHours),
  };
}

export async function fetchVerticals(): Promise<VerticalsResponse> {
  const raw = await apiRequest<unknown>('/home/verticals', { auth: false });
  const parsed = parseVerticalsResponse(raw);
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)).catch(() => {});
  return parsed;
}

let hydrating = false;
export function hydrateVerticalsCache(): void {
  if (hydrating || useVerticalsStore.getState().hydrated) return;
  hydrating = true;
  void AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      if (!raw) return;
      const parsed = parseVerticalsResponse(JSON.parse(raw));
      if (!useVerticalsStore.getState().hydrated) useVerticalsStore.getState().setConfig(parsed);
    })
    .catch(() => {})
    .finally(() => {
      hydrating = false;
      useVerticalsStore.getState().markHydrated();
    });
}

// Mount once on Home: hydrates offline cache immediately, then refreshes the
// backend config in the background without blocking or flickering the UI.
export function useVerticals(): VerticalConfig[] {
  const verticals = useVerticalsStore((state) => state.verticals);
  const setConfig = useVerticalsStore((state) => state.setConfig);

  useEffect(() => {
    hydrateVerticalsCache();
  }, []);

  const query = useQuery({
    queryKey: ['home-verticals'],
    queryFn: fetchVerticals,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: 1,
  });

  useEffect(() => {
    if (query.data) setConfig(query.data);
  }, [query.data, setConfig]);

  return verticals;
}

export function useVerticalConfig(id: VerticalId): VerticalConfig {
  return useVerticalsStore((state) => findVertical(state.verticals, id));
}
