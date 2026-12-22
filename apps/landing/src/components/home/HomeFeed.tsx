'use client';
// Home page body: offers, a "best deals" shelf, the category groups, then one
// shelf per category that nearby stores stock. Shelves need a delivery pin;
// offers and categories show for everyone.
import { PromoCarousel } from './banners/PromoCarousel';
import { CategorySections } from './categories/CategorySections';
import { LocationPrompt, RailSkeleton } from './location/LocationPrompt';
import { ProductRail } from './products/ProductRail';
import { railPricing, railVariant } from './products/railProduct';
import { ValueStrip } from './trust/ValueStrip';
import { productsInCategory, useHomeCatalog } from './useHomeCatalog';
import type { Product } from '@/features/commerce/types';

const RAIL_SIZE = 16;
const MIN_PER_CATEGORY_RAIL = 3;
const MAX_CATEGORY_RAILS = 6;

// Biggest discount first, then cheapest: the shelf that earns the first look.
function bestDeals(products: Product[]): Product[] {
  const score = (p: Product) => railPricing(p, railVariant(p));
  return [...products]
    .sort((a, b) => (score(b).discountPercent ?? 0) - (score(a).discountPercent ?? 0) || score(a).price - score(b).price)
    .slice(0, RAIL_SIZE);
}

export function HomeFeed() {
  const { sections, catalog, reload } = useHomeCatalog();
  const products = catalog.kind === 'ready' ? catalog.products : [];
  const categoryRails = sections
    .flatMap((section) => section.categories)
    .map((category) => ({ category, items: productsInCategory(products, category) }))
    .filter((rail) => rail.items.length >= MIN_PER_CATEGORY_RAIL)
    .slice(0, MAX_CATEGORY_RAILS);

  return (
    <div className="home-feed" id="shop-products">
      <PromoCarousel />
      {catalog.kind === 'no-location' && <LocationPrompt />}
      {catalog.kind === 'error' && <LocationPrompt message={catalog.message} onRetry={reload} />}
      {catalog.kind === 'loading' && <RailSkeleton />}
      {catalog.kind === 'ready' && products.length === 0 && (
        <LocationPrompt message="No shop delivers to this location yet. Try another delivery location." onRetry={reload} />
      )}
      <ProductRail title="Best deals near you" products={bestDeals(products)} href="/shop" />
      <CategorySections sections={sections} />
      {categoryRails.map(({ category, items }) => (
        <ProductRail key={category.id} title={category.name} products={items.slice(0, RAIL_SIZE)} href={`/shop?category=${category.id}`} />
      ))}
      <ValueStrip />
    </div>
  );
}
