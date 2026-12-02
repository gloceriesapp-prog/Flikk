'use client';

// Optional main-card slides: explicitly picked products supply live prices,
// while each slide requires uploaded artwork. Never substitute product photos.
import { ProductPinPicker } from '@/components/home/ProductPinPicker';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { imageSlotsFor, type ItemConfig, type ItemId } from '@/lib/home/todayGrid';
import type { Product } from '@/lib/types';

type Images = ItemConfig['images'];
const rupees = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function PhotoSlotsEditor({ id, images, products, onChange }: { id: ItemId; images: Images; products: Product[]; onChange: (next: Images) => void }) {
  const slots = imageSlotsFor(id);
  const picked = images.mode === 'picked' ? images.productIds : [];
  const photos = images.mode === 'picked' ? images.photos ?? {} : {};
  const byId = new Map(products.map((p) => [p.id, p]));
  const pick = (productIds: string[], nextPhotos = photos) => {
    const kept = Object.fromEntries(Object.entries(nextPhotos).filter(([pid]) => productIds.includes(pid)));
    onChange({ mode: 'picked', productIds: productIds.slice(0, slots), ...(Object.keys(kept).length ? { photos: kept } : {}) });
  };
  const setPhoto = (pid: string, url: string | null) => {
    const next = { ...photos };
    if (url) next[pid] = url; else delete next[pid];
    pick(picked, next);
  };

  return (
    <div>
      <p className="text-xs font-medium text-muted">Photos · {slots} slot{slots === 1 ? '' : 's'}</p>
      <p className="mb-2 text-[11px] text-muted">
        Pick products for live pricing, then upload a custom image for each slide. A slide without a custom image is skipped.
      </p>
      <div className="flex gap-4 text-xs">
        <label className="flex items-center gap-1"><input type="radio" checked={images.mode === 'auto'} onChange={() => onChange({ mode: 'auto' })} />No rotating images</label>
        <label className="flex items-center gap-1"><input type="radio" checked={images.mode === 'picked'} onChange={() => pick([])} />Custom slides (up to {slots})</label>
      </div>
      {images.mode === 'picked' && (
        <div className="mt-2 flex flex-col gap-2">
          <ProductPinPicker productIds={picked} products={products} capacity={slots} onChange={(ids) => pick(ids)} />
          {picked.length > 0 && <p className="text-[11px] text-muted">Price, MRP and name update automatically. A custom image is required for every slide.</p>}
          {picked.map((pid, index) => {
            const product = byId.get(pid);
            const custom = photos[pid];
            const photo = custom;
            const mrp = product?.originalPrice != null && product.originalPrice > product.price ? product.originalPrice : null;
            return (
              <div key={pid} className="flex items-center gap-3 rounded-xl border border-border p-2 text-xs">
                <span className="w-4 text-center font-semibold text-muted">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{product?.name ?? 'Product not in the list (removed?)'}</p>
                  {product && <p className="text-muted">{rupees(product.price)}{mrp != null && <s className="ml-1.5">{rupees(mrp)}</s>} · {product.storeName}</p>}
                  {!photo && <p className="text-danger">No photo: upload one, or this slot is skipped.</p>}
                </div>
                <ProductImageUpload key={custom ?? 'custom-image'} imageUrl={photo || undefined} bucket="appsui" small onChange={(url) => setPhoto(pid, url || null)} />
                {custom && <button type="button" onClick={() => setPhoto(pid, null)} className="rounded-lg border border-border px-2 py-1 text-[11px] text-ink">Remove custom image</button>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
