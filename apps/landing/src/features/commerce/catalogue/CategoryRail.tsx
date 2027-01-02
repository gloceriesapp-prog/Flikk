'use client';
// Side rail on category pages: subcategories of the active category when
// available, otherwise sibling categories in the same group.
import Image from 'next/image';
import Link from 'next/link';
import type { HomeCategory } from './useCategorySections';
import type { Subcategory } from './useSubcategories';

interface Props {
  categoryId: string;
  categoryImage?: string | null;
  categories: HomeCategory[];
  subcategories: Subcategory[];
  activeSubcategory: string | null;
}

export function CategoryRail({
  categoryId,
  categoryImage,
  categories,
  subcategories,
  activeSubcategory,
}: Props) {
  if (subcategories.length > 0) {
    return (
      <nav className="shop-rail" aria-label="Subcategories">
        <Link
          href={`/shop?category=${encodeURIComponent(categoryId)}`}
          aria-current={!activeSubcategory ? 'page' : undefined}
        >
          <span>
            {categoryImage ? (
              <Image src={categoryImage} alt="" fill sizes="56px" className="object-contain p-1" />
            ) : (
              'All'
            )}
          </span>
          All
        </Link>
        {subcategories.map((sub) => (
          <Link
            key={sub.id}
            href={`/shop?category=${encodeURIComponent(categoryId)}&subcategory=${encodeURIComponent(sub.id)}`}
            aria-current={sub.id === activeSubcategory ? 'page' : undefined}
          >
            <span>
              {sub.image_url ? (
                <Image src={sub.image_url} alt="" fill sizes="56px" className="object-contain p-1" />
              ) : (
                sub.name.slice(0, 1)
              )}
            </span>
            {sub.name}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <nav className="shop-rail" aria-label="Categories">
      {categories.map((category) => (
        <Link
          key={category.id}
          href={`/shop?category=${encodeURIComponent(category.id)}`}
          aria-current={category.id === categoryId ? 'page' : undefined}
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
