'use client';
import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import LocationModal from '@/components/location/LocationModal';
import { commerceApi } from './api';
import { ProductCard } from './ProductCard';
import type { Product } from './types';
interface Pin {
  lat: number;
  lng: number;
}
interface Page {
  products: Product[];
  nextCursor: string | null;
}
export function Storefront() {
  const params = useSearchParams();
  const router = useRouter();
  const [directory, setDirectory] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    commerceApi<{ id: string; name: string }[]>('/categories', { signal: controller.signal })
      .then(setDirectory)
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const [pin, setPin] = useState<Pin | null>(null),
    [location, setLocation] = useState('Choose delivery location'),
    [picker, setPicker] = useState(false),
    [query, setQuery] = useState(params.get('q') ?? ''),
    [search, setSearch] = useState(params.get('q') ?? ''),
    [products, setProducts] = useState<Product[]>([]),
    [cursor, setCursor] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [retry, setRetry] = useState(0);
  const category = params.get('category'),
    product = params.get('product');
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('gloceries_user_coords') ?? 'null');
      if (stored && Number.isFinite(stored.lat) && Number.isFinite(stored.lng)) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setPin(stored);
        setLocation(localStorage.getItem('gloceries_user_location') ?? 'Your delivery location');
      } else setPicker(true);
    } catch {
      setPicker(true);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);
  function url(after?: string) {
    const filter = new URLSearchParams({
      lat: String(pin!.lat),
      lng: String(pin!.lng),
      limit: '30',
    });
    if (after) filter.set('after', after);
    if (search.length >= 2) {
      filter.set('q', search);
      return `/browse/search?${filter}`;
    }
    if (category) {
      filter.set('category', category);
      return `/browse/category?${filter}`;
    }
    return product
      ? `/browse/product/${encodeURIComponent(product)}?${filter}`
      : `/browse/catalog?${filter}`;
  }
  useEffect(() => {
    if (!pin) return;
    const controller = new AbortController();
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBusy(true);
    setError('');
    setProducts([]);
    setCursor(null);
    const filter = new URLSearchParams({ lat: String(pin.lat), lng: String(pin.lng), limit: '30' });
    if (search.length >= 2) filter.set('q', search);
    if (category) filter.set('category', category);
    const path =
      search.length >= 2
        ? '/browse/search'
        : category
          ? '/browse/category'
          : product
            ? `/browse/product/${encodeURIComponent(product)}`
            : '/browse/catalog';
    commerceApi<Page>(`${path}?${filter}`, { signal: controller.signal })
      .then((data) => {
        if (active) {
          setProducts(data.products);
          setCursor(data.nextCursor);
        }
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Could not load products.');
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [pin, search, category, product, retry]);
  async function more() {
    if (busy || !cursor) return;
    setBusy(true);
    setError('');
    try {
      const data = await commerceApi<Page>(url(cursor));
      setProducts((current) => [
        ...current,
        ...data.products.filter((p) => !current.some((old) => old.id === p.id)),
      ]);
      setCursor(data.nextCursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load products.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <section className="web-shop-intro">
        <div>
          <p className="web-eyebrow">Shop your neighbourhood</p>
          <h1>
            Everything you need.
            <br />
            <span>Delivered with care.</span>
          </h1>
          <button className="web-location" onClick={() => setPicker(true)}>
            ⌖ {location} <span>Change</span>
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(query.trim());
          }}
        >
          <label className="sr-only" htmlFor="shop-search">
            Search products
          </label>
          <input
            id="shop-search"
            type="search"
            placeholder="Search groceries, fresh food and more"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={100}
          />
          <button className="web-primary">Search</button>
        </form>
      </section>
      {directory.length > 0 && (
        <label className="web-category-filter">
          Shop by category
          <select
            aria-label="Shop by category"
            value={category ?? ''}
            onChange={(event) => {
              setQuery('');
              setSearch('');
              router.push(
                event.target.value
                  ? `/shop?category=${encodeURIComponent(event.target.value)}`
                  : '/shop',
              );
            }}
          >
            <option value="">All products</option>
            {directory.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <section aria-live="polite">
        <div className="web-section-heading">
          <h2>
            {search.length >= 2
              ? `Results for “${search}”`
              : product
                ? 'Choose your pack'
                : category
                  ? 'Shop this category'
                  : 'Fresh picks for you'}
          </h2>
          <span>Prices and availability checked at checkout</span>
        </div>
        {error && (
          <div className="web-error" role="alert">
            {error} <button onClick={() => setRetry((n) => n + 1)}>Retry</button>
          </div>
        )}
        <div className="web-product-grid">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
        {busy && <p className="web-empty">Loading your local products…</p>}
        {!busy && !error && pin && !products.length && (
          <div className="web-empty">
            <h2>No products available here yet</h2>
            <p>Try another search or check your delivery location.</p>
            <button className="web-primary" onClick={() => setPicker(true)}>
              Change location
            </button>
          </div>
        )}
        {cursor && (
          <button className="web-secondary web-load-more" disabled={busy} onClick={more}>
            Show more products
          </button>
        )}
      </section>
      <LocationModal
        isOpen={picker}
        onClose={() => setPicker(false)}
        currentLocation={location}
        isFirstVisit={!pin}
        onSelectLocation={(text, coordinates) => {
          if (!coordinates) {
            setError('Choose a location with a map pin to see deliverable products.');
            return;
          }
          setPin(coordinates);
          setLocation(text);
          setPicker(false);
          localStorage.setItem('gloceries_user_location', text);
          localStorage.setItem('gloceries_user_coords', JSON.stringify(coordinates));
        }}
      />
    </>
  );
}
