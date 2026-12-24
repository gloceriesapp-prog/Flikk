'use client';
// One horizontally scrolling shelf of live products with a "See all" link and
// arrow buttons on wide screens.
import { useEffect, useRef, useState } from 'react';
import type { Product } from '@/features/commerce/types';
import { ChevronLeftIcon, ChevronRightIcon } from '@/components/icons/iconly';
import { SectionHeader } from '../SectionHeader';
import { ProductTile } from '@/features/commerce/product/ProductTile';

export function ProductRail({ title, products, href }: { title: string; products: Product[]; href: string }) {
  const track = useRef<HTMLDivElement>(null);
  // Arrows only when the shelf is wider than the screen.
  const [overflowing, setOverflowing] = useState(false);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setOverflowing(el.scrollWidth > el.clientWidth + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [products.length]);
  if (products.length === 0) return null;
  const scroll = (direction: 1 | -1) =>
    track.current?.scrollBy({ left: direction * track.current.clientWidth * 0.8 });

  return (
    <section className="home-section" aria-label={title}>
      <SectionHeader title={title} href={href} />
      <div className="home-rail">
        {overflowing && <button className="home-rail-arrow left" aria-label={`Scroll ${title} left`} onClick={() => scroll(-1)}><ChevronLeftIcon size={18} /></button>}
        <div ref={track} className="home-rail-track">
          {products.map((product) => (
            <ProductTile key={product.id} product={product} />
          ))}
        </div>
        {overflowing && <button className="home-rail-arrow right" aria-label={`Scroll ${title} right`} onClick={() => scroll(1)}><ChevronRightIcon size={18} /></button>}
      </div>
    </section>
  );
}
