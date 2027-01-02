'use client';
// Brand tiles from admin's Popular Brands list. Nothing shows until it has some.
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { commerceApi } from '@/features/commerce/api';
import { SectionHeader } from '../SectionHeader';

interface Brand {
  id: string;
  name: string;
  imageUrl: string | null;
}

/** The logo, or the first letter when there is none or it fails to load. */
function BrandLogo({ brand }: { brand: Brand }) {
  const [failed, setFailed] = useState(false);
  if (!brand.imageUrl || failed) return brand.name.slice(0, 1);
  return (
    <Image unoptimized src={brand.imageUrl} alt="" width={54} height={54} className="object-contain" onError={() => setFailed(true)} />
  );
}

export function BrandRow({ title }: { title: string }) {
  const [brands, setBrands] = useState<Brand[]>([]);
  useEffect(() => {
    let active = true;
    commerceApi<Brand[]>('/categories/popular-brands')
      .then((data) => active && Array.isArray(data) && setBrands(data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  if (!brands.length) return null;
  return (
    <section className="home-section">
      <SectionHeader title={title} />
      <ul className="home-brands">
        {brands.map((brand) => (
          <li key={brand.id}>
            <Link href={`/shop?q=${encodeURIComponent(brand.name)}`} className="home-brand">
              <span className="home-brand-tile" aria-hidden="true">
                <BrandLogo brand={brand} />
              </span>
              <span className="home-brand-name">{brand.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
