'use client';
// Side rail on category pages: the other categories in the same group.
import Image from 'next/image';
import Link from 'next/link';
import type { HomeCategory } from './useCategorySections';

export function CategoryRail({ categories, active }: { categories: HomeCategory[]; active: string }) {
  return (
    <nav className="shop-rail" aria-label="Categories">
      {categories.map((category) => (
        <Link
          key={category.id}
          href={`/shop?category=${encodeURIComponent(category.id)}`}
          aria-current={category.id === active ? 'page' : undefined}
        >
          <span>
            {category.image_url ? (
              <Image src={category.image_url} alt="" fill sizes="56px" className="object-contain p-1" />
            ) : (
              category.name.slice(0, 1)
            )}
          </span>
          {category.name}
        </Link>
      ))}
    </nav>
  );
}
