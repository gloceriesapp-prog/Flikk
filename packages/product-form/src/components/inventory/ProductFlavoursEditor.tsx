'use client';

// Types of one product (product_options): Anjal as Whole cleaned or Steaks,
// Bingo Mad Angles in Achaari Masti... Each has its own photo and name, and
// either its own sizes (weight, prices, stock; backend migration
// 20261223150000) or the product's. Customers pick one next to the size and
// quantity; the order line keeps the type (20261105120000).

import { useLayoutEffect, useRef } from 'react';
import { Plus, X } from '../icons';
import { ProductVariantsEditor, emptyVariant } from './ProductVariantsEditor';
import type { ProductOption, ProductVariant } from '../../lib/types';
import { MAX_PRODUCT_OPTIONS, packKey } from '../../lib/productValidation';
import { appendProductPhotos, swapFirstGalleryPhoto, type UploadedPhoto } from '../../lib/productPhotoUpload';
import { MAX_EXTRA_IMAGES } from '../../lib/productValidation';
import { ProductImageUpload } from './ProductImageUpload';
import { ProductGalleryEditor } from './ProductGalleryEditor';

const FIELD_CLASS =
  'w-full rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10';

// The product's sizes as a start for the type's own: any price already set for
// this type is kept, stock has to be counted.
function copySizes(option: ProductOption, variants: ProductVariant[]): ProductVariant[] {
  return variants.map((v) => ({
    unitType: v.unitType, quantity: v.quantity, platformMarkup: v.platformMarkup,
    price: option.priceOverrides?.[packKey(v)]?.price ?? v.price,
    originalPrice: option.priceOverrides?.[packKey(v)]?.originalPrice ?? v.originalPrice,
  }));
}

export function ProductFlavoursEditor({ category = '', options, variants = [], onChange, onBusyChange, preserveOriginal = false, removeGeminiWatermark = false, onPhotoUploaded }: {
  preserveOriginal?: boolean;
  removeGeminiWatermark?: boolean;
  onPhotoUploaded?: (photo: UploadedPhoto) => void;
  category?: string;
  options: ProductOption[];
  variants?: ProductVariant[];
  onChange: (options: ProductOption[]) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const latest = useRef(options);
  const pending = useRef(0);
  // Sizes typed before switching to "Same as product", in case of a switch back.
  const parked = useRef<Record<string, ProductVariant[]>>({});
  useLayoutEffect(() => { latest.current = options; }, [options]);
  const keyOf = (option: ProductOption) => option.id ?? option.editorId;
  // Upload completion targets a stable row and its latest state, even when
  // another flavour or a name changes while the request is in flight.
  function update(key: string | undefined, patch: (option: ProductOption) => Partial<ProductOption>) {
    const next = latest.current.map((option) => keyOf(option) === key ? { ...option, ...patch(option) } : option);
    latest.current = next;
    onChange(next);
  }
  function busy(uploading: boolean) {
    pending.current = Math.max(0, pending.current + (uploading ? 1 : -1));
    onBusyChange?.(pending.current > 0);
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        Types <span className="normal-case text-muted/70">— optional; a cut, style or flavour with its own photo, weights, prices and stock. The product itself stays the first choice.</span>
      </p>
      {options.map((option, index) => (
        <div key={keyOf(option)} className="flex flex-col gap-3 rounded-xl border border-border p-2">
          <div className="flex items-center gap-2">
            <ProductImageUpload
              small
              preserveOriginal={preserveOriginal} removeGeminiWatermark={removeGeminiWatermark} onPhotoUploaded={onPhotoUploaded}
              imageUrl={option.imageUrl}
              onUploadingChange={busy}
              onChange={(imageUrl) => update(keyOf(option), (current) => ({
                imageUrl,
                extraImageUrls: current.extraImageUrls?.filter((url) => url !== imageUrl),
              }))}
            />
            <input
              value={option.name}
              onChange={(e) => update(keyOf(option), () => ({ name: e.target.value }))}
              placeholder="Type name (e.g. Steaks, Whole cleaned, Achaari Masti)"
              maxLength={60}
              className={FIELD_CLASS}
              aria-label={`Type ${index + 1} name`}
            />
            <label className="flex shrink-0 items-center gap-1 text-xs text-ink">
              <input type="checkbox" checked={option.isAvailable} onChange={(e) => update(keyOf(option), () => ({ isAvailable: e.target.checked }))} />
              In stock
            </label>
            <button type="button" onClick={() => onChange(options.filter((_, i) => i !== index))} className="text-muted hover:text-danger" aria-label={`Remove type ${index + 1}`}>
              <X size={16} />
            </button>
          </div>
          <div role="radiogroup" aria-label={`Type ${index + 1} sizes and prices`} className="flex gap-1 self-start rounded-lg bg-accent p-1">
            {[true, false].map((own) => (
              <button key={String(own)} type="button" role="radio" aria-checked={own === !!option.packs?.length}
                onClick={() => {
                  if (own === !!option.packs?.length) return;
                  const key = keyOf(option) ?? '';
                  if (!own) parked.current[key] = option.packs ?? [];
                  update(key, (current) => own
                    ? { packs: parked.current[key] ?? copySizes(current, variants), priceOverrides: {}, stockQuantity: null }
                    : { packs: [] });
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${own === !!option.packs?.length ? 'bg-card text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>
                {own ? 'Its own sizes and prices' : 'Same as product'}
              </button>
            ))}
          </div>
          {option.packs?.length ? (
            <ProductVariantsEditor owner={`Type ${index + 1} `} category={category} variants={option.packs}
              onChange={(packs) => update(keyOf(option), () => ({ packs }))} />
          ) : (
            <>
              <p className="text-xs text-muted">
                Sold in every size listed for the product, from the same stock
                {Object.keys(option.priceOverrides ?? {}).length ? `, at its saved prices: ${Object.entries(option.priceOverrides!).map(([pack, value]) => `${pack.split(':').reverse().join(' ')} ₹${value.price}`).join(', ')}. To change them, choose “Its own sizes and prices”.` : ' and at the same prices.'}
              </p>
              <label className="text-xs font-semibold text-ink">
                Limit for this type (packs)
                <input type="number" min="0" max="1000000" step="1" value={option.stockQuantity ?? ''}
                  onChange={(e) => update(keyOf(option), () => ({ stockQuantity: e.target.value === '' ? null : Number(e.target.value) }))}
                  placeholder="No limit: use the product's stock" aria-label={`Type ${index + 1} stock quantity`} className={`${FIELD_CLASS} mt-1`} />
              </label>
            </>
          )}
          <ProductGalleryEditor
            preserveOriginal={preserveOriginal} removeGeminiWatermark={removeGeminiWatermark} onPhotoUploaded={onPhotoUploaded}
            max={MAX_EXTRA_IMAGES + 1}
            urls={option.extraImageUrls ?? []}
            hasCover={!!option.imageUrl}
            onChange={(extraImageUrls) => update(keyOf(option), () => ({ extraImageUrls }))}
            onSwapCover={() => update(keyOf(option), (current) => swapFirstGalleryPhoto(current) ?? {})}
            onUploadingChange={busy}
            onUpload={(photos) => update(keyOf(option), (current) => {
              const { imageUrl, extraImageUrls } = appendProductPhotos(current, photos, false, MAX_EXTRA_IMAGES + 1);
              return { imageUrl, extraImageUrls };
            })}
          />
        </div>
      ))}
      {options.length < MAX_PRODUCT_OPTIONS && (
        <button
          type="button"
          onClick={() => onChange([...options, { editorId: crypto.randomUUID(), name: '', isAvailable: true, extraImageUrls: [], packs: [emptyVariant()] }])}
          className="flex items-center gap-1.5 self-start rounded-[10px] border border-border px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-accent hover:text-ink"
        >
          <Plus size={13} />
          Add type
        </button>
      )}
    </div>
  );
}
