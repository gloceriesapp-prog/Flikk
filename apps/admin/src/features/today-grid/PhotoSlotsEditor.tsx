'use client';

import { ProductPinPicker } from '@/components/home/ProductPinPicker';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { imageSlotsFor, type ItemConfig, type ItemId } from '@/lib/home/todayGrid';
import type { Product } from '@/lib/types';
import { heroProductPrices } from './heroProductPrices';

type Images = ItemConfig['images'];

export function PhotoSlotsEditor({ id, images, products, onChange, onUploadingChange, onEditProduct, onAddProduct }: {
  id: ItemId; images: Images; products: Product[]; onChange: (next: Images) => void;
  onUploadingChange: (slot: string, active: boolean) => void;
  onEditProduct: (product: Product) => void; onAddProduct: () => void;
}) {
  const slots = imageSlotsFor(id);
  const picked = images.mode === 'picked' ? images.productIds : [];
  const photos = images.mode === 'picked' ? images.photos ?? {} : {};
  const displayPrices = images.mode === 'picked' ? images.displayPrices ?? {} : {};
  const byId = new Map(products.map(product => [product.id, product]));
  const pick = (productIds: string[], nextPhotos = photos) => {
    const kept = Object.fromEntries(Object.entries(nextPhotos).filter(([pid]) => productIds.includes(pid)));
    onChange({ mode: 'picked', productIds: productIds.slice(0, slots), ...(Object.keys(kept).length ? { photos: kept } : {}), displayPrices: Object.fromEntries(Object.entries(displayPrices).filter(([pid]) => productIds.includes(pid))) });
  };
  const setPhoto = (pid: string, url: string | null) => {
    const next = { ...photos }; if (url) next[pid] = url; else delete next[pid]; pick(picked, next);
  };
  return <section aria-label="Hero product slides" className="flex flex-col gap-3 rounded-xl border border-border p-3">
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm font-semibold text-ink">Hero slides · {picked.length}/{slots}</p>
      <button type="button" disabled={picked.length >= slots} onClick={onAddProduct} className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">Create product</button>
    </div>
    <p className="text-xs text-muted">Choose up to four products in display order. Add your own slide image or explicitly use that product’s photo. Set separate display prices for this hero. Blank fields use catalogue prices; cart and checkout prices stay unchanged.</p>
    <ProductPinPicker productIds={picked} products={products} capacity={slots} limit={slots} onChange={ids => pick(ids)} />
    {picked.map((pid, index) => {
      const product = byId.get(pid); const custom = photos[pid]; const prices = product ? heroProductPrices(product) : null;
      return <div key={pid} className="flex flex-wrap items-start gap-3 rounded-xl border border-border p-3 text-xs">
        <span className="font-semibold text-muted">Slide {index + 1}</span>
        <div className="min-w-[160px] flex-1">
          <p className="font-semibold text-ink">{product?.name ?? 'Product no longer in the catalogue'}</p>
          {product && <p className="mt-0.5 text-muted">{product.storeName} · {product.unit}{product.stockStatus === 'out_of_stock' ? ' · Out of stock: skipped in the app' : ''}</p>}
          {prices && <div className="mt-2 grid grid-cols-3 gap-2">
            {(['storePrice', 'mrp', 'price'] as const).map(key => <label key={key} className="flex flex-col gap-1 text-muted">
              {key === 'storePrice' ? 'Store price (display)' : key === 'mrp' ? 'MRP (display)' : 'Selling price (display)'}
              <input type="number" min="0" max="10000000" step="0.01" aria-label={`Slide ${index + 1} ${key}`} value={displayPrices[pid]?.[key] ?? ''}
                placeholder={String(prices[key] ?? '')} className="w-full rounded-lg border border-border px-2 py-1.5 text-ink"
                onChange={event => {
                  const value = event.target.value;
                  const next = { ...displayPrices[pid] };
                  if (value === '') delete next[key]; else if (Number.isFinite(event.target.valueAsNumber)) next[key] = event.target.valueAsNumber; else return;
                  onChange({ mode: 'picked', productIds: picked, photos, displayPrices: { ...displayPrices, [pid]: next } });
                }} />
            </label>)}
          </div>}
          <div className="mt-2 flex flex-wrap gap-2">
            {product && <button type="button" onClick={() => onEditProduct(product)} className="rounded-lg border border-border px-2 py-1 font-semibold text-ink">Edit catalogue product</button>}
            {product?.imageUrl && <button type="button" onClick={() => setPhoto(pid, product.imageUrl!)} className="rounded-lg border border-border px-2 py-1 text-ink">Use product photo</button>}
            {custom && <button type="button" onClick={() => setPhoto(pid, null)} className="rounded-lg border border-border px-2 py-1 text-ink">Remove slide image</button>}
          </div>
          {!custom && <p className="mt-1 text-danger">Choose a slide image before publishing.</p>}
        </div>
        <ProductImageUpload key={custom ?? 'empty'} imageUrl={custom} bucket="appsui" small onUploadingChange={active => onUploadingChange(`hero-slide-${pid}`, active)} onChange={url => setPhoto(pid, url || null)} />
      </div>;
    })}
    <p className="text-[11px] text-muted">Hero display prices are saved only with this draft. Editing the catalogue product saves separately. Carousel selections and artwork go live after Apply to draft → Save draft → Publish. Unavailable products are skipped automatically.</p>
  </section>;
}
