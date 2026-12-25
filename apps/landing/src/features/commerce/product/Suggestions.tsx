'use client';
// Items like this one; when the shop has none, other items nearby.
import { useEffect, useState } from 'react';
import { commerceApi } from '../api';
import type { Product } from '../types';
import { useDeliveryPin } from '../catalogue/useDeliveryPin';
import { ProductTile } from './ProductTile';

export function Suggestions({ productId }: { productId: string }) {
  const { pin } = useDeliveryPin();
  const [result, setResult] = useState<{ title: string; products: Product[] } | null>(null);
  const lat = pin?.lat;
  const lng = pin?.lng;

  useEffect(() => {
    if (lat === undefined || lng === undefined) return;
    let active = true;
    const at = `lat=${lat}&lng=${lng}`;
    const load = async () => {
      const similar = await commerceApi<{ products: Product[] }>(
        `/stores/products/similar/page?${at}&limit=10&exclude=${encodeURIComponent(productId)}`,
      );
      if (similar.products.length) return { title: 'Similar items', products: similar.products };
      const nearby = await commerceApi<{ products: Product[] }>(`/browse/catalog?${at}&limit=11`);
      return {
        title: 'You may also like',
        products: nearby.products.filter((p) => p.id !== productId).slice(0, 10),
      };
    };
    // Suggestions are extra: if they fail to load, the page simply has none.
    load()
      .then((next) => active && setResult(next))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [productId, lat, lng]);

  if (!result?.products.length) return null;
  return (
    <section className="pdp-suggest" aria-label={result.title}>
      <h2>{result.title}</h2>
      <ul>
        {result.products.map((product) => (
          <li key={product.id}>
            <ProductTile product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}
