'use client';
// Compact card for the home rails: photo tile with the add control on it,
// name, pack, discount line and price. Adds straight to the shared web cart;
// products that need a cut, flavour or temperature open the full shop card.
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { CartLine, Product } from '@/features/commerce/types';
import { lineKey } from '@/features/commerce/cart';
import { useWebCart } from '@/features/commerce/CommerceProvider';
import { formatRupees, railAvailable, railNeedsChoice, railPricing, railUnit, railVariant } from './railProduct';

export function RailProductCard({ product }: { product: Product }) {
  const { lines, change } = useWebCart();
  const [variantId, setVariantId] = useState(() => railVariant(product)?.id ?? '');
  const variant = railVariant(product, variantId);
  const { price, mrp, discountPercent } = railPricing(product, variant);
  const unit = railUnit(product, variant);
  const available = railAvailable(product, variant);
  const needsChoice = railNeedsChoice(product);

  const line: CartLine = {
    key: '',
    product_id: product.id,
    store_id: product.store_id,
    name: product.name,
    image: product.image_url,
    unit,
    quantity: 1,
    price,
    variant_id: variant?.id ?? null,
    ...(product.serving_options?.length === 1 ? { serving: product.serving_options[0] } : {}),
  };
  line.key = lineKey(line);
  const quantity = lines.find((item) => item.key === line.key)?.quantity ?? 0;
  const maxQuantity = Math.min(999, variant?.stock_quantity ?? product.stock_quantity ?? 999);

  return (
    <article className="home-card">
      <div className="home-card-photo">
        {product.image_url ? (
          <Image src={product.image_url} alt={product.name} fill sizes="(max-width:640px) 40vw, 180px" className="object-contain p-2" />
        ) : (
          <span className="home-card-noimage">{product.name.slice(0, 1)}</span>
        )}
        <div className="home-card-action">
          {!available ? (
            <span className="home-card-soldout">Sold out</span>
          ) : needsChoice ? (
            <Link href={`/shop?q=${encodeURIComponent(product.name)}`} className="home-card-add" aria-label={`Choose options for ${product.name}`}>
              +
            </Link>
          ) : quantity ? (
            <div className="home-card-stepper">
              <button aria-label={`Remove one ${product.name}`} onClick={() => change(line, -1)}>−</button>
              <span aria-live="polite">{quantity}</span>
              <button aria-label={`Add one ${product.name}`} disabled={quantity >= maxQuantity} onClick={() => change(line, 1)}>+</button>
            </div>
          ) : (
            <button className="home-card-add" aria-label={`Add ${product.name}`} onClick={() => change(line, 1)}>
              +
            </button>
          )}
        </div>
        {product.is_veg != null && (
          <span className={`home-card-veg ${product.is_veg ? '' : 'nonveg'}`} aria-label={product.is_veg ? 'Vegetarian' : 'Non-vegetarian'} />
        )}
      </div>
      <h3 className="home-card-name">{product.name}</h3>
      {product.product_variants.length > 1 ? (
        <select className="home-card-pack" aria-label={`Pack for ${product.name}`} value={variantId} onChange={(e) => setVariantId(e.target.value)}>
          {product.product_variants.map((v) => (
            <option key={v.id} value={v.id}>
              {v.quantity} {v.unit_type}
            </option>
          ))}
        </select>
      ) : (
        <p className="home-card-unit">{unit}</p>
      )}
      <p className="home-card-offer">{discountPercent ? `${discountPercent}% OFF` : ''}</p>
      <p className="home-card-price">
        <strong>{formatRupees(price)}</strong>
        {mrp && <del>{formatRupees(mrp)}</del>}
      </p>
    </article>
  );
}
