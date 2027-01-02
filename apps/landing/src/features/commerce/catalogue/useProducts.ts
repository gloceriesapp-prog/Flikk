'use client';
// One query against the location-scoped catalogue, with cursor paging. State is
// stored with the URL it answers, so "loading" is derived and old results can
// never show under a new search.
import { useEffect, useState } from 'react';
import { commerceApi } from '../api';
import type { Product } from '../types';
import type { Pin } from './useDeliveryPin';

interface Page {
  products: Product[];
  nextCursor: string | null;
}
interface Query {
  search?: string;
  category?: string | null;
  subcategory?: string | null;
  productId?: string;
}
interface Result {
  url: string;
  products: Product[];
  cursor: string | null;
  error: string;
  loadingMore: boolean;
}

function queryUrl(pin: Pin, { search, category, subcategory, productId }: Query) {
  const params = new URLSearchParams({ lat: String(pin.lat), lng: String(pin.lng), limit: '30' });
  if (productId) return `/browse/product/${encodeURIComponent(productId)}?${params}`;
  if (search && search.length >= 2) {
    params.set('q', search);
    return `/browse/search?${params}`;
  }
  if (category) {
    params.set('category', category);
    if (subcategory) params.set('subcategory', subcategory);
    return `/browse/category?${params}`;
  }
  return `/browse/catalog?${params}`;
}
const message = (e: unknown) => (e instanceof Error ? e.message : 'Could not load products.');

export function useProducts(pin: Pin | null, query: Query) {
  const url = pin ? queryUrl(pin, query) : '';
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const done = (next: Omit<Result, 'url' | 'loadingMore'>) => {
      if (!controller.signal.aborted) setResult({ url, loadingMore: false, ...next });
    };
    commerceApi<Page>(url, { signal: controller.signal })
      .then((page) => done({ products: page.products, cursor: page.nextCursor, error: '' }))
      .catch((e) => done({ products: [], cursor: null, error: message(e) }));
    return () => controller.abort();
  }, [url, attempt]);

  const current = result?.url === url ? result : null;
  const update = (change: (value: Result) => Partial<Result>) =>
    setResult((value) => (value?.url === url ? { ...value, ...change(value) } : value));

  async function more() {
    if (!current?.cursor || current.loadingMore) return;
    update(() => ({ loadingMore: true, error: '' }));
    try {
      const page = await commerceApi<Page>(`${url}&after=${encodeURIComponent(current.cursor)}`);
      update((value) => ({
        loadingMore: false,
        cursor: page.nextCursor,
        products: [
          ...value.products,
          ...page.products.filter((p) => !value.products.some((old) => old.id === p.id)),
        ],
      }));
    } catch (e) {
      update(() => ({ loadingMore: false, error: message(e) }));
    }
  }
  function retry() {
    setResult(null);
    setAttempt((n) => n + 1);
  }

  const status = !current
    ? 'loading'
    : current.error && !current.products.length
      ? 'error'
      : 'ready';
  return {
    status: status as 'loading' | 'error' | 'ready',
    products: current?.products ?? [],
    error: current?.error ?? '',
    hasMore: Boolean(current?.cursor),
    loadingMore: current?.loadingMore ?? false,
    more,
    retry,
  };
}
