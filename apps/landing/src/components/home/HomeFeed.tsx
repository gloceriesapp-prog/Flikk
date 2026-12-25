'use client';
// Home page body. Which sections appear, and in what order, comes from the
// admin "Website home" layout for this screen size. Product shelves need a
// delivery pin; the banner and categories show for everyone.
import { Fragment, type ReactNode } from 'react';
import { HeroBanner } from './banners/HeroBanner';
import { CategorySections } from './categories/CategorySections';
import { LocationPrompt, RailSkeleton } from './location/LocationPrompt';
import { ProductRail } from './products/ProductRail';
import { pricingOf, variantOf } from '@/features/commerce/product/model';
import { ValueStrip } from './trust/ValueStrip';
import { productsInCategory, useHomeCatalog } from './useHomeCatalog';
import { useDevice, useWebHome } from './useWebHome';
import { BrandRow } from './brands/BrandRow';
import { PromoRow } from './promos/PromoRow';
import { AppBand } from '@/components/download/AppBand';
import type { WebBlock, WebBlockType } from '../../../../../packages/home-content/webHome.js';
import type { Product } from '@/features/commerce/types';

const RAIL_SIZE = 16;
const MIN_PER_CATEGORY_RAIL = 3;
const MAX_CATEGORY_RAILS = 6;
const SHELVES: WebBlockType[] = ['deals', 'category', 'categoryRails'];

// Biggest discount first, then cheapest: the shelf that earns the first look.
function bestDeals(products: Product[]): Product[] {
  const score = (p: Product) => pricingOf(p, variantOf(p));
  return [...products]
    .sort((a, b) => (score(b).discountPercent ?? 0) - (score(a).discountPercent ?? 0) || score(a).price - score(b).price)
    .slice(0, RAIL_SIZE);
}

export function HomeFeed() {
  const home = useWebHome();
  const device = useDevice();
  const { sections, catalog, reload } = useHomeCatalog();
  if (!home || !device)
    return (
      <div className="home-feed" id="shop-products">
        <RailSkeleton />
      </div>
    );

  const products = catalog.kind === 'ready' ? catalog.products : [];
  const categories = sections.flatMap((section) => section.categories);
  const blocks = home[device].filter((block) => block.visible);
  // The location/loading/error message sits where the first product shelf goes.
  const firstShelf = blocks.find((block) => SHELVES.includes(block.type));

  const status = (
    <>
      {catalog.kind === 'no-location' && <LocationPrompt />}
      {catalog.kind === 'error' && <LocationPrompt message={catalog.message} onRetry={reload} />}
      {catalog.kind === 'loading' && <RailSkeleton />}
      {catalog.kind === 'ready' && products.length === 0 && (
        <LocationPrompt message="No shop delivers to this location yet. Try another delivery location." onRetry={reload} />
      )}
    </>
  );

  function render(block: WebBlock): ReactNode {
    switch (block.type) {
      case 'banner':
        return <HeroBanner banner={block} />;
      case 'categories':
        return <CategorySections sections={sections} />;
      case 'brands':
        return <BrandRow title={block.title ?? ''} />;
      case 'promos':
        return <PromoRow title={block.title ?? ''} cards={block.cards ?? []} />;
      case 'deals':
        return <ProductRail title={block.title ?? ''} products={bestDeals(products)} href="/shop" />;
      case 'category': {
        const category = categories.find((item) => item.id === block.categoryId);
        if (!category) return null;
        const items = productsInCategory(products, category).slice(0, RAIL_SIZE);
        return <ProductRail title={block.title || category.name} products={items} href={`/shop?category=${category.id}`} />;
      }
      case 'categoryRails':
        return categories
          .map((category) => ({ category, items: productsInCategory(products, category) }))
          .filter((rail) => rail.items.length >= MIN_PER_CATEGORY_RAIL)
          .slice(0, MAX_CATEGORY_RAILS)
          .map(({ category, items }) => (
            <ProductRail key={category.id} title={category.name} products={items.slice(0, RAIL_SIZE)} href={`/shop?category=${category.id}`} />
          ));
      case 'values':
        return <ValueStrip />;
      case 'app':
        return <AppBand />;
    }
  }

  return (
    <div className="home-feed" id="shop-products">
      {blocks.map((block) => (
        <Fragment key={block.id}>
          {block === firstShelf && status}
          {render(block)}
        </Fragment>
      ))}
    </div>
  );
}
