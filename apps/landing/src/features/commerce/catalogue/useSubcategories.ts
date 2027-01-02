'use client';
// Subcategories for the active category at the customer's delivery pin.
import { useEffect, useState } from 'react';
import { commerceApi } from '../api';
import type { Pin } from './useDeliveryPin';

export interface Subcategory {
  id: string;
  name: string;
  image_url: string | null;
  item_count?: number;
}

interface State {
  key: string;
  items: Subcategory[];
}

export function useSubcategories(pin: Pin | null, category: string | null) {
  const key = pin && category ? `${category}:${pin.lat},${pin.lng}` : '';
  const [state, setState] = useState<State | null>(null);

  useEffect(() => {
    if (!key || !pin || !category) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ lat: String(pin.lat), lng: String(pin.lng) });
    commerceApi<Subcategory[]>(`/categories/${encodeURIComponent(category)}/subcategories?${params}`, {
      signal: controller.signal,
    })
      .then((items) => {
        if (!controller.signal.aborted) setState({ key, items: Array.isArray(items) ? items : [] });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ key, items: [] });
      });
    return () => controller.abort();
  }, [key, pin, category]);

  const current = state?.key === key ? state.items : [];
  return {
    subcategories: current,
    loading: Boolean(key) && state?.key !== key,
  };
}
