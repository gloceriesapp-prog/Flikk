// The server owns the published Admin schedule. Keep its current artwork on
// screen while refreshing at a boundary, after an error, or on foreground return.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../store/useAuthStore';
import { useLocationStore } from '../../../store/useLocationStore';
import { fetchTodayGrid } from './api';

export const GRID_TIMER_CAP_MS = 6 * 3_600_000;
export const GRID_RETRY_MS = 30_000;
const MISSING_BOUNDARY_MS = 60_000;

export function useTodayGrid() {
  const location = useLocationStore((s) => s.location);
  const customerId = useAuthStore((s) => s.customerId);
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(() => AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);
  const enabled = !!location && focused && foreground;
  const query = useQuery({
    queryKey: ['home', 'today-grid', location?.latitude, location?.longitude, customerId],
    queryFn: ({ signal }) => fetchTodayGrid(signal),
    enabled,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    refetchOnMount: 'always',
  });
  const { refetch, isFetching, dataUpdatedAt, errorUpdatedAt, isError } = query;
  const refreshAt = query.data?.refreshAt;

  useEffect(() => {
    // Reconcile even a recently cached response when Home becomes visible:
    // the app may have slept across a slot edge. Reuse any request in flight.
    if (enabled) void refetch({ cancelRefetch: false });
  }, [enabled, refetch]);

  useEffect(() => {
    if (!enabled || isFetching) return;
    const due = refreshAt ? Date.parse(refreshAt) - Date.now() : NaN;
    const delay = isError ? GRID_RETRY_MS
      : Number.isFinite(due) ? (due > 0 ? Math.min(due, GRID_TIMER_CAP_MS) : GRID_RETRY_MS)
      : MISSING_BOUNDARY_MS;
    const timer = setTimeout(() => void refetch({ cancelRefetch: false }), delay);
    return () => clearTimeout(timer);
    // Rearm after every result, including identical cached data or an error.
    // Depending only on refreshAt strands long slots after the 6-hour cap.
  }, [enabled, isFetching, refreshAt, dataUpdatedAt, errorUpdatedAt, isError, refetch]);

  return query;
}
