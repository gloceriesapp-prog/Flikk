'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Product } from '../types';
import { PageBar } from '../common/PageBar';
import { useProducts } from '../catalogue/useProducts';
import { useDeliveryPin } from '../catalogue/useDeliveryPin';
import { LocationRequired } from '../catalogue/LocationRequired';
import { GridSkeleton, Notice } from '../common/Notice';
import { QuantityControl } from './QuantityControl';
import { VegMark } from './VegMark';
import { Gallery } from './Gallery';
import { UnitPicker } from './UnitPicker';
import { WhyShop } from './WhyShop';
import { Suggestions } from './Suggestions';
import { useCategorySections } from '../catalogue/useCategorySections';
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
  const { sections } = useCategorySections();
  const variant = variantOf(product, selection.variantId, selection.optionId);
  const { price, mrp } = pricingOf(product, variant, selection.optionId);
  const missing = missingChoice(product, selection);
  const available = isAvailable(product, variant, selection.optionId);
  const servings = product.serving_options ?? [];
  const line = cartLine(product, selection);
  const category = sections.flatMap((s) => s.categories).find((c) => c.name === product.category);
  // A chosen flavour shows its own photos when it has any.
  const option = product.product_options?.find((o) => o.id === selection.optionId);
  const source = option?.image_url ? option : product;
  const images = [...new Set([source.image_url, ...(source.extra_image_urls ?? [])])].filter(
    (url): url is string => Boolean(url),
  );

  return (
    <article className="shop-detail">
      <PageBar title={product.name} action={<ShareButton title={product.name} />} />
      {/* Photo and details share one block, so the sticky photo stops where they end. */}
      <div className="pdp-top">
        <Gallery key={option?.id ?? 'product'} images={images} name={product.name} />
        <div className="pdp-info">
          <nav aria-label="Breadcrumb" className="pdp-crumbs">
            <Link href="/">Home</Link> /{' '}
            <Link href={category ? `/shop?category=${encodeURIComponent(category.id)}` : '/shop'}>{product.category}</Link> /{' '}
            <span aria-current="page">{product.name}</span>
          </nav>
          <div className="pdp-title">
            <h1>{product.name}</h1>
            <VegMark veg={product.is_veg} />
          </div>
          {product.stores?.name && <p className="pdp-from">From {product.stores.name}</p>}
          <UnitPicker
            product={product}
            optionId={selection.optionId}
            variantId={variant?.id}
            unit={line.unit}
            onChange={(variantId) => pick({ variantId })}
          />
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
              <span className="pdp-unit">{line.unit}</span>
              <strong>{formatRupees(price)}</strong>
              {mrp && (
                <span className="pdp-mrp">
                  MRP <del>{formatRupees(mrp)}</del>
                </span>
              )}
              <small>{missing ?? 'Final bill shown at checkout'}</small>
            </p>
            {available ? (
              <QuantityControl
                line={line}
                max={maxQuantity(product, variant)}
                blocked={Boolean(missing)}
                label="Add to cart"
              />
            ) : (
              <span className="shop-soldout">Sold out</span>
            )}
          </div>
          <WhyShop />
          <section className="shop-highlights">
            <h2>Product details</h2>
            <dl>
              <dt>Pack size</dt>
              <dd>{line.unit}</dd>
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
            <section className="pdp-about">
              <h2>About this item</h2>
              <p>{product.description}</p>
            </section>
          )}
        </div>
      </div>
      <Suggestions productId={product.id} />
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
