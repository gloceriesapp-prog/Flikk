'use client';

// Matches for the products on screen, fetched again whenever that list changes.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Match } from '@/lib/productDuplicates';
import type { Product } from '@/lib/types';

export function useSimilarProducts(ids: string[]) {
  const key = ids.join(',');
  const [matches, setMatches] = useState<Record<string, Match<Product>[]>>({});
  const [note, setNote] = useState('');

  // A slow reply for an earlier list must not replace a newer one.
  const wanted = useRef(key);

  const reload = useCallback(async () => {
    wanted.current = key;
    if (!key) return;
    try {
      const response = await fetch(`/api/approvals/products/similar?ids=${key}`, { cache: 'no-store' });
      const body = await response.json();
      if (wanted.current !== key) return;
      if (!response.ok) throw new Error(body.error);
      setMatches(body.matches);
      setNote(body.unavailable ? '“Already listed” warnings need the latest database update (migration 20261231100000).' : '');
    } catch {
      setNote('Could not check for products already listed.');
    }
  }, [key]);

  useEffect(() => { Promise.resolve().then(reload); }, [reload]);
  return { matches, note, reload };
}
