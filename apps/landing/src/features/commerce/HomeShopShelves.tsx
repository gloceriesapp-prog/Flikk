'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import ProductCarousel from '@/components/products/ProductCarousel';
import SubcategoriesGrid from '@/components/subcategories/SubcategoriesGrid';
import LocalPicks from '@/components/local/LocalPicks';
import type { LandingProduct, LandingCategory } from '@/lib/products';
import { commerceApi } from './api';
import type { Product } from './types';
export function HomeShopShelves() {
  const [products, setProducts] = useState<LandingProduct[]>([]),
    [categories, setCategories] = useState<LandingCategory[]>([]),
    [status, setStatus] = useState(
      'Choose your delivery location to see products from nearby stores.',
    ),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    async function load() {
      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;
      let pin: { lat: number; lng: number } | null = null;
      try {
        pin = JSON.parse(localStorage.getItem('gloceries_user_coords') ?? 'null');
      } catch {}
      if (!pin || !Number.isFinite(pin.lat) || !Number.isFinite(pin.lng)) {
        setStatus('Choose your delivery location to see products from nearby stores.');
        return;
      }
      setStatus('Loading your neighbourhood shop…');
      try {
        const params = new URLSearchParams({ lat: String(pin.lat), lng: String(pin.lng) });
        const [page, directory] = await Promise.all([
          commerceApi<{ products: Product[] }>(`/browse/catalog?${params}`, {
            signal: requestController.signal,
          }),
          commerceApi<{ id: string; name: string; image_url: string | null }[]>('/categories', {
            signal: requestController.signal,
          }),
        ]);
        if (!active || controller !== requestController) return;
        const mapped = page.products.map((product) => {
          const variant =
            product.product_variants.find((v) => v.is_default) ?? product.product_variants[0];
          const price = variant?.price ?? product.price;
          const original = variant?.original_price ?? product.original_price;
          return {
            id: product.id,
            name: product.name,
            quantity: variant ? `${variant.quantity} ${variant.unit_type}` : (product.unit ?? ''),
            price,
            originalPrice: original != null && original > price ? original : undefined,
            image: product.image_url ?? '',
            saved:
              original != null && original > price
                ? Math.round((original - price) * 100) / 100
                : undefined,
          };
        });
        setProducts(mapped);
        setCategories(
          directory
            .filter((category) => category.image_url)
            .map((category) => ({
              id: category.id,
              name: category.name,
              image: category.image_url!,
              products: [],
            })),
        );
        setStatus(
          mapped.length
            ? ''
            : 'There are no deliverable products for this location yet. Try another delivery location.',
        );
      } catch (e) {
        if (active && controller === requestController && !requestController.signal.aborted) {
          setProducts([]);
          setStatus(e instanceof Error ? e.message : 'Products could not load. Please retry.');
        }
      }
    }
    void load();
    window.addEventListener('gloceries:location-changed', load);
    return () => {
      active = false;
      controller?.abort();
      window.removeEventListener('gloceries:location-changed', load);
    };
  }, [retry]);
  return (
    <div id="shop-products">
      {status && (
        <div className="mx-auto max-w-[1440px] px-6 py-10">
          <p role="status" className="text-slate-600">
            {status}
          </p>
          <div className="mt-4 flex gap-4">
            <Link className="web-primary" href="/shop">
              Choose location & shop
            </Link>
            <button className="web-link" onClick={() => setRetry((n) => n + 1)}>
              Refresh products
            </button>
          </div>
        </div>
      )}
      <SubcategoriesGrid categories={categories} />
      <ProductCarousel products={products} title="Shop from stores near you" />
      <LocalPicks products={products.slice(8, 18)} />
    </div>
  );
}
