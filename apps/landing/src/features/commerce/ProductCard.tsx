'use client';
import { useState } from 'react';
import Image from 'next/image';
import type { Product, CartLine } from './types';
import { lineKey } from './cart';
import { useWebCart } from './CommerceProvider';
import { isChickenProduct } from '../../../../../packages/product-options/chicken.cjs';
export function ProductCard({ product }: { product: Product }) {
  const { lines, change } = useWebCart();
  const [variantId, setVariantId] = useState(
    product.product_variants.find((v) => v.is_default)?.id ?? product.product_variants[0]?.id ?? '',
  );
  const [optionId, setOptionId] = useState(''),
    [cut, setCut] = useState<'' | 'small' | 'medium' | 'large'>(''),
    [serving, setServing] = useState('');
  const options = product.product_options ?? [];
  const option = options.find((o) => o.id === optionId);
  const packs = option?.packs ?? product.product_variants;
  const variant = packs.find((v) => v.id === variantId) ?? (option?.packs ? packs[0] : undefined);
  const override = option?.customer_prices?.[variantId || 'default'];
  const price = override?.price ?? variant?.price ?? product.price;
  const mrp = override?.original_price ?? variant?.original_price ?? product.original_price;
  const chicken = isChickenProduct({
    category: product.category,
    name: product.name,
    cutOptionsEnabled: product.cut_options_enabled,
  });
  const unit = variant ? `${variant.quantity} ${variant.unit_type}` : (product.unit ?? '');
  const servings = product.serving_options ?? [];
  const chosenServing = serving || (servings.length === 1 ? servings[0] : undefined);
  const available =
    product.is_in_stock !== false &&
    product.stock_status !== 'out_of_stock' &&
    product.stock_tracking_enabled !== false &&
    (!product.stock_tracking_enabled ||
      (product.stock_quantity != null && product.stock_quantity > 0)) &&
    (!variant ||
      (variant.stock_quantity !== 0 &&
        !(packs.length > 1 && variant.stock_quantity == null)));
  const incomplete =
    (chicken && !cut) || (options.length > 0 && !optionId) || (servings.length > 1 && !serving);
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
    ...(cut ? { cut_size: cut } : {}),
    ...(optionId ? { option_id: optionId } : {}),
    ...(chosenServing ? { serving: chosenServing } : {}),
  };
  line.key = lineKey(line);
  const quantity = lines.find((item) => item.key === line.key)?.quantity ?? 0;
  return (
    <article className="web-product">
      <div className="web-product-photo">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            sizes="(max-width:600px) 45vw, 220px"
            className="object-contain"
          />
        ) : (
          <span>No image</span>
        )}
        {product.is_veg != null && (
          <span
            className={`web-veg ${product.is_veg ? '' : 'nonveg'}`}
            aria-label={product.is_veg ? 'Vegetarian' : 'Non-vegetarian'}
          >
            ●
          </span>
        )}
      </div>
      <div className="web-product-content">
        <small>{product.stores?.name}</small>
        <h2>{product.name}</h2>
        {packs.length > 1 ? (
          <label className="web-select-label">
            Pack
            <select
              aria-label={`Pack for ${product.name}`}
              value={variant?.id ?? ''}
              onChange={(e) => setVariantId(e.target.value)}
            >
              {packs.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.quantity} {v.unit_type}
                  {v.stock_quantity === 0 ? ' — out of stock' : ''}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="web-muted">{unit}</p>
        )}
        {options.length > 0 && (
          <label className="web-select-label">
            Flavour
            <select value={optionId} onChange={(e) => setOptionId(e.target.value)} required>
              <option value="">Choose flavour</option>
              {options.map((o) => (
                <option
                  key={o.id}
                  value={o.id}
                  disabled={!o.is_available || o.stock_quantity === 0}
                >
                  {o.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {chicken && (
          <label className="web-select-label">
            Chicken pieces · required
            <select value={cut} onChange={(e) => setCut(e.target.value as typeof cut)} required>
              <option value="">Choose size</option>
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
            </select>
          </label>
        )}
        {servings.length > 1 && (
          <label className="web-select-label">
            Temperature
            <select value={serving} onChange={(e) => setServing(e.target.value)}>
              <option value="">Choose temperature</option>
              {servings.map((s) => (
                <option key={s} value={s}>
                  {s.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="web-product-bottom">
          <span>
            <strong>₹{price.toFixed(2)}</strong>
            {mrp != null && mrp > price && <del>₹{mrp.toFixed(2)}</del>}
          </span>
          {!available ? (
            <small>Out of stock</small>
          ) : quantity ? (
            <div className="web-stepper">
              <button aria-label={`Remove one ${product.name}`} onClick={() => change(line, -1)}>
                −
              </button>
              <span>{quantity}</span>
              <button
                disabled={
                  quantity >=
                  Math.min(999, variant?.stock_quantity ?? product.stock_quantity ?? 999)
                }
                aria-label={`Add one ${product.name}`}
                onClick={() => change(line, 1)}
              >
                +
              </button>
            </div>
          ) : (
            <button
              className="web-add"
              disabled={Boolean(incomplete) || (!option?.is_available && Boolean(optionId))}
              onClick={() => change(line, 1)}
            >
              ADD
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
