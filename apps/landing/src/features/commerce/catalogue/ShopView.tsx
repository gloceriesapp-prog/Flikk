'use client';
// Search results, a category, or everything nearby — chosen by the URL.
import { useWebHome } from '@/components/home/useWebHome';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { SearchIcon } from '@/components/icons/iconly';
import { PageBar } from '../common/PageBar';
import { useRouter, useSearchParams } from 'next/navigation';
import { ProductTile } from '../product/ProductTile';
import { GridSkeleton, Notice } from '../common/Notice';
import { SearchBar } from './SearchBar';
import { CategoryRail } from './CategoryRail';
import { LocationRequired } from './LocationRequired';
import { useCategorySections } from './useCategorySections';
import { useDeliveryPin } from './useDeliveryPin';
import { useProducts } from './useProducts';
import { useSubcategories } from './useSubcategories';

export function ShopView() {
  useWebHome(); // applies the admin category colour
  const params = useSearchParams();
  const router = useRouter();
  const search = (params.get('q') ?? '').trim().slice(0, 100);
  const category = params.get('category');
  const subcategory = params.get('subcategory');
  const linkedProduct = params.get('product');
  const { pin, ready } = useDeliveryPin();
  const { sections } = useCategorySections();
  const { subcategories } = useSubcategories(pin, category);
  const { status, products, error, hasMore, loadingMore, more, retry } = useProducts(pin, {
    search,
    category,
    subcategory,
  });

  // Old marketing links used /shop?product=id.
  useEffect(() => {
    if (linkedProduct) router.replace(`/product/${encodeURIComponent(linkedProduct)}`);
  }, [linkedProduct, router]);

  const sentinelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void more();
      },
      { rootMargin: '240px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, more]);

  const group = sections.find((s) => s.categories.some((c) => c.id === category));
  const rail = category ? (group ?? { categories: sections.flatMap((s) => s.categories) }).categories : [];
  const activeCategory = rail.find((c) => c.id === category);
  const searching = search.length >= 2;
  const searchPage = params.has('search');
  const title = searching
    ? `Results for “${search}”`
    : category
      ? (activeCategory?.name ?? 'Category')
      : 'All products';

  const productContent = (
    <section className={category && !searching ? 'shop-category-content' : undefined} aria-live="polite" aria-busy={status === 'loading'}>
      <h1 className="sr-only">{title}</h1>
      {ready && !pin ? (
        <LocationRequired />
      ) : status === 'loading' ? (
        <GridSkeleton />
      ) : status === 'error' ? (
        <Notice title="Products could not load" text={error} onAction={retry} />
      ) : !products.length ? (
        <Notice
          title={searching ? 'No matches' : 'Nothing here yet'}
          text="Try another search or change your delivery location at the top."
        />
      ) : (
        <>
          <div className={searching || category ? 'shop-grid wide' : 'shop-grid'}>
            {products.map((product) => (
              <ProductTile key={product.id} product={product} />
            ))}
          </div>
          {error && (
            <p className="web-error" role="alert">
              {error}
            </p>
          )}
          {hasMore && (
            <div ref={sentinelRef} className="py-4 text-center text-xs font-medium text-slate-500">
              {loadingMore ? 'Loading more…' : ''}
            </div>
          )}
        </>
      )}
    </section>
  );

  if (category && !searching) {
    return (
      <div className="shop-category-shell">
        <header className="shop-category-header">
          <div className="shop-category-title-wrap">
            <h1>{title}</h1>
            {status === 'ready' && !hasMore && (
              <span className="shop-category-count">{products.length} items</span>
            )}
          </div>
          <Link href="/shop?search=1" aria-label="Search all products" className="shop-category-search">
            <SearchIcon size={20} />
          </Link>
        </header>
        <div className={rail.length || subcategories.length ? 'shop-category-body has-rail' : 'shop-category-body'}>
          {(rail.length > 0 || subcategories.length > 0) && (
            <CategoryRail
              categoryId={category}
              categoryImage={activeCategory?.image_url}
              categories={rail}
              subcategories={subcategories}
              activeSubcategory={subcategory}
            />
          )}
          {productContent}
        </div>
      </div>
    );
  }

  return (
    <div className="shop-layout">
      {searching || searchPage ? (
        <SearchBar key={search} query={search} />
      ) : (
        <PageBar
          title={title}
          subtitle={status === 'ready' && !hasMore ? `${products.length} items` : undefined}
          action={
            <Link href="/shop?search=1" aria-label="Search all products">
              <SearchIcon size={22} />
            </Link>
          }
        />
      )}
      {searchPage && !searching && sections.length > 0 && (
        <ul className="shop-chips" aria-label="Browse by category">
          {sections
            .flatMap((section) => section.categories)
            .map((item) => (
              <li key={item.id}>
                <Link href={`/shop?category=${encodeURIComponent(item.id)}`}>{item.name}</Link>
              </li>
            ))}
        </ul>
      )}
      {productContent}
    </div>
  );
}
