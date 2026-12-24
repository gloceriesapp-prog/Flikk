'use client';
// Search results, a category, or everything nearby — chosen by the URL.
import { useWebHome } from '@/components/home/useWebHome';
import { useEffect } from 'react';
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

export function ShopView() {
  useWebHome(); // applies the admin category colour
  const params = useSearchParams();
  const router = useRouter();
  const search = (params.get('q') ?? '').trim().slice(0, 100);
  const category = params.get('category');
  const linkedProduct = params.get('product');
  const { pin, ready, save } = useDeliveryPin();
  const { sections } = useCategorySections();
  const { status, products, error, hasMore, loadingMore, more, retry } = useProducts(pin, {
    search,
    category,
  });

  // Old marketing links used /shop?product=id.
  useEffect(() => {
    if (linkedProduct) router.replace(`/product/${encodeURIComponent(linkedProduct)}`);
  }, [linkedProduct, router]);

  const group = sections.find((s) => s.categories.some((c) => c.id === category));
  const rail = category ? (group ?? { categories: sections.flatMap((s) => s.categories) }).categories : [];
  const searching = search.length >= 2;
  const searchPage = params.has('search');
  const title = searching
    ? `Results for “${search}”`
    : category
      ? (rail.find((c) => c.id === category)?.name ?? 'Category')
      : 'All products';

  return (
    <div className={rail.length && !searching ? 'shop-layout has-rail' : 'shop-layout'}>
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
      {rail.length > 0 && !searching && <CategoryRail categories={rail} active={category!} />}
      <section aria-live="polite" aria-busy={status === 'loading'}>
        <h1 className="sr-only">{title}</h1>
        {ready && !pin ? (
          <LocationRequired onSelect={save} />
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
              <button
                type="button"
                className="web-secondary web-load-more"
                disabled={loadingMore}
                onClick={more}
              >
                {loadingMore ? 'Loading…' : 'Show more products'}
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
