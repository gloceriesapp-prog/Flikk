'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ChevronRightIcon } from '@/components/icons/iconly';
import type { Product } from '../types';
import { PageBar } from '../common/PageBar';
import { useProducts } from '../catalogue/useProducts';
import { useDeliveryPin } from '../catalogue/useDeliveryPin';
import { LocationRequired } from '../catalogue/LocationRequired';
import { GridSkeleton, Notice } from '../common/Notice';
import { QuantityControl } from './QuantityControl';
import { VegMark } from './VegMark';
import {
  CUT_SIZES,
  cartLine,
  formatRupees,
  isAvailable,
  maxQuantity,
  missingChoice,
  needsCut,
  pricingOf,
  variantOf,
  type Selection,
} from './model';

function Choices<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T | undefined;
  options: { value: T; label: string; disabled?: boolean }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="shop-choices">
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={legend}
            checked={value === option.value}
            disabled={option.disabled}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}

function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    try {
      if (navigator.share) return await navigator.share({ title, url: window.location.href });
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
    } catch {
      /* The user closed the share sheet. */
    }
  }
  return (
    <button type="button" className="shop-share" onClick={share}>
      {copied ? 'Link copied' : 'Share'}
    </button>
  );
}

function Detail({ product }: { product: Product }) {
  const [selection, setSelection] = useState<Selection>({});
  const pick = (next: Selection) => setSelection((current) => ({ ...current, ...next }));
  const variant = variantOf(product, selection.variantId);
  const { price, mrp, discountPercent } = pricingOf(product, variant, selection.optionId);
  const missing = missingChoice(product, selection);
  const available = isAvailable(product, variant);
  const servings = product.serving_options ?? [];

  return (
    <article className="shop-detail">
      <PageBar title={product.name} action={<ShareButton title={product.name} />} />
      <div className="shop-detail-photo">
        {product.image_url ? (
          <Image
            src={product.image_url}
            alt={product.name}
            fill
            priority
            sizes="(max-width:800px) 100vw, 480px"
            className="object-contain p-4"
          />
        ) : (
          <span>{product.name.slice(0, 1)}</span>
        )}
      </div>
      <div className="shop-detail-info">
        <VegMark veg={product.is_veg} />
        <h1>{product.name}</h1>
        {product.stores?.name && <p className="shop-unit">From {product.stores.name}</p>}
        {product.product_variants.length > 1 ? (
          <Choices
            legend="Pack size"
            value={variant?.id}
            onChange={(variantId) => pick({ variantId })}
            options={product.product_variants.map((v) => ({
              value: v.id,
              label: `${v.quantity} ${v.unit_type} · ${formatRupees(pricingOf(product, v, selection.optionId).price)}`,
              disabled: !isAvailable(product, v),
            }))}
          />
        ) : (
          <p className="shop-unit">{cartLine(product, selection).unit}</p>
        )}
        {(product.product_options?.length ?? 0) > 0 && (
          <Choices
            legend="Flavour"
            value={selection.optionId}
            onChange={(optionId) => pick({ optionId })}
            options={product.product_options!.map((o) => ({
              value: o.id,
              label: o.name,
              disabled: !o.is_available || o.stock_quantity === 0,
            }))}
          />
        )}
        {needsCut(product) && (
          <Choices
            legend="Piece size"
            value={selection.cut}
            onChange={(cut) => pick({ cut })}
            options={CUT_SIZES.map((size) => ({
              value: size,
              label: size[0].toUpperCase() + size.slice(1),
            }))}
          />
        )}
        {servings.length > 1 && (
          <Choices
            legend="Temperature"
            value={selection.serving}
            onChange={(serving) => pick({ serving })}
            options={servings.map((s) => ({ value: s, label: s.replaceAll('_', ' ') }))}
          />
        )}
        <div className="shop-buy">
          <p className="shop-price">
            <strong>{formatRupees(price)}</strong>
            {mrp && <del>{formatRupees(mrp)}</del>}
            {discountPercent && <span className="shop-offer">{discountPercent}% OFF</span>}
            <small>{missing ?? 'Final bill shown at checkout'}</small>
          </p>
          {available ? (
            <QuantityControl
              line={cartLine(product, selection)}
              max={maxQuantity(product, variant)}
              blocked={Boolean(missing)}
            />
          ) : (
            <span className="shop-soldout">Sold out</span>
          )}
        </div>
        <section className="shop-highlights">
          <h2>Highlights</h2>
          <dl>
            <dt>Pack size</dt>
            <dd>{cartLine(product, selection).unit}</dd>
            <dt>Category</dt>
            <dd>{product.category}</dd>
            {product.is_veg != null && (
              <>
                <dt>Type</dt>
                <dd>{product.is_veg ? 'Vegetarian' : 'Non-vegetarian'}</dd>
              </>
            )}
            {product.stores?.name && (
              <>
                <dt>Sold by</dt>
                <dd>{product.stores.name}</dd>
              </>
            )}
          </dl>
        </section>
        {product.description && (
          <section>
            <h2>About this item</h2>
            <p>{product.description}</p>
          </section>
        )}
        <Link href="/shop" className="shop-more">
          Browse more products <ChevronRightIcon size={16} />
        </Link>
      </div>
    </article>
  );
}

export function ProductDetail({ id }: { id: string }) {
  const { pin, ready, save } = useDeliveryPin();
  const { status, products, error, retry } = useProducts(pin, { productId: id });
  if (ready && !pin) return <LocationRequired onSelect={save} />;
  if (status === 'loading') return <GridSkeleton count={2} />;
  if (status === 'error') return <Notice title="Product could not load" text={error} onAction={retry} />;
  const product = products.find((item) => item.id === id);
  if (!product)
    return (
      <Notice title="Not available here" text="No shop near this location has this item right now.">
        <Link href="/shop" className="web-primary">
          Browse products
        </Link>
      </Notice>
    );
  return <Detail key={product.id} product={product} />;
}
