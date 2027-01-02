// One horizontally scrolling shelf of live products with a "See all" link.
import type { Product } from '@/features/commerce/types';
import { SectionHeader } from '../SectionHeader';
import { ProductTile } from '@/features/commerce/product/ProductTile';

export function ProductRail({ title, products, href }: { title: string; products: Product[]; href: string }) {
  if (products.length === 0) return null;

  return (
    <section className="home-section" aria-label={title}>
      <SectionHeader title={title} href={href} />
      <div className="home-rail">
        <div className="home-rail-track">
          {products.map((product) => (
            <ProductTile key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
