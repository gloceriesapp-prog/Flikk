'use client';
// Everything the home feed reads, through the same /api/commerce gateway the
// shop uses: the category groups admin arranges (GET /category-sections, no
// location needed) and, once a delivery pin is set, the live products that
// nearby stores can deliver (two pages of GET /browse/catalog).
import { useEffect, useState } from 'react';
import { commerceApi } from '@/features/commerce/api';
import type { Product } from '@/features/commerce/types';

export interface HomeCategory {
  id: string;
  name: string;
  image_url: string | null;
  source_categories: string[];
}
export interface HomeCategorySection {
  id: string;
  name: string;
  show_on_home: boolean;
  categories: HomeCategory[];
}
export type CatalogState =
  | { kind: 'no-location' }
  | { kind: 'loading' }
  | { kind: 'ready'; products: Product[] }
  | { kind: 'error'; message: string };

const PAGES = 2;
const PIN_KEY = 'gloceries_user_coords';

function readPin(): { lat: number; lng: number } | null {
  try {
    const pin = JSON.parse(localStorage.getItem(PIN_KEY) ?? 'null');
    return pin && Number.isFinite(pin.lat) && Number.isFinite(pin.lng) ? pin : null;
  } catch {
    return null;
  }
}

export function useHomeCatalog() {
  const [sections, setSections] = useState<HomeCategorySection[]>([]);
  const [catalog, setCatalog] = useState<CatalogState>({ kind: 'loading' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    commerceApi<HomeCategorySection[]>('/category-sections', { signal: controller.signal })
      .then((rows) => setSections(rows.filter((s) => s.show_on_home && s.categories.length)))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let controller: AbortController | null = null;
    async function load() {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      const pin = readPin();
      if (!pin) return setCatalog({ kind: 'no-location' });
      setCatalog({ kind: 'loading' });
      try {
        const products: Product[] = [];
        let after: string | null = null;
        for (let page = 0; page < PAGES; page++) {
          const params = new URLSearchParams({ lat: String(pin.lat), lng: String(pin.lng) });
          if (after) params.set('after', after);
          const result: { products: Product[]; nextCursor: string | null } = await commerceApi(
            `/browse/catalog?${params}`,
            { signal: current.signal },
          );
          products.push(...result.products);
          after = result.nextCursor;
          if (!after) break;
        }
        if (controller === current) setCatalog({ kind: 'ready', products });
      } catch (e) {
        if (controller === current && !current.signal.aborted) {
          setCatalog({ kind: 'error', message: e instanceof Error ? e.message : 'Products could not load.' });
        }
      }
    }
    void load();
    window.addEventListener('gloceries:location-changed', load);
    return () => {
      controller?.abort();
      window.removeEventListener('gloceries:location-changed', load);
    };
  }, [retry]);

  return { sections, catalog, reload: () => setRetry((n) => n + 1) };
}

// Products for one home category: its catalogue categories (source_categories).
export function productsInCategory(products: Product[], category: HomeCategory): Product[] {
  const names = new Set(category.source_categories);
  return products.filter((p) => names.has(p.category));
}
