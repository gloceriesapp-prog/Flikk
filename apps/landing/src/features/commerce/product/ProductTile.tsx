'use client';
// The one product card, used by home shelves and every grid. Simple products
// add in place; anything with packs or choices opens the product page.
import Image from 'next/image';
import Link from 'next/link';
import { PlusIcon } from '@/components/icons/iconly';
import type { Product } from '../types';
import { useWebCart } from '../CommerceProvider';
import { QuantityControl } from './QuantityControl';
import { VegMark } from './VegMark';
import {
  cartLine,
  formatRupees,
  hasAvailablePack,
  isAvailable,
  maxQuantity,
  needsChoice,
  pricingOf,
  unitOf,
  variantOf,
} from './model';

export function ProductTile({ product }: { product: Product }) {
  const { lines } = useWebCart();
  const variant = variantOf(product);
  const { price, mrp, discountPercent } = pricingOf(product, variant);
  const packs = product.product_variants.length;
  const href = `/product/${product.id}`;
  const opensPage = packs > 1 || needsChoice(product);
  const inCart = lines
    .filter((line) => line.product_id === product.id)
    .reduce((total, line) => total + line.quantity, 0);

  return (
    <article className="shop-tile">
      <div className="shop-tile-photo">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="shop-tile-image">
          {product.image_url ? (
            <Image
              src={product.image_url}
              alt=""
              fill
              sizes="(max-width:640px) 45vw, 200px"
              className="object-contain p-2"
            />
          ) : (
            <span>{product.name.slice(0, 1)}</span>
          )}
        </Link>
        <div className="shop-tile-action">
          {!(opensPage ? hasAvailablePack(product) : isAvailable(product, variant)) ? (
            <span className="shop-soldout">Sold out</span>
          ) : opensPage ? (
            <Link
              href={href}
              className="shop-add compact"
              aria-label={`Choose options for ${product.name}`}
            >
              {inCart ? <b>{inCart}</b> : <PlusIcon size={20} />}
            </Link>
          ) : (
            <QuantityControl line={cartLine(product)} max={maxQuantity(product, variant)} compact />
          )}
        </div>
        <VegMark veg={product.is_veg} />
      </div>
      <h3 className="shop-name">
        <Link href={href}>{product.name}</Link>
      </h3>
      {product.description && <p className="shop-desc">{product.description}</p>}
      <p className="shop-unit">
        {unitOf(product, variant)}
        {packs > 1 && ` · ${packs} options`}
      </p>
      <p className="shop-offer">{discountPercent ? `${discountPercent}% OFF` : ''}</p>
      <p className="shop-price">
        <strong>{formatRupees(price)}</strong>
        {mrp && <del>{formatRupees(mrp)}</del>}
      </p>
    </article>
  );
}
