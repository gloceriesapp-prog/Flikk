'use client';

import { useRef, useState } from 'react';
import { CameraCapture } from './CameraCapture';
import { packPrice, parseAmount } from '@/lib/pricing';
import { api, rupees, type CatalogueProduct, type Options } from './types';

const MAX_PHOTOS = 5;
const MAX_PACKS = 8;
const UNITS = [['g', 'g'], ['kg', 'kg'], ['ml', 'ml'], ['l', 'L'], ['pc', 'pc']] as const;

interface PackDraft { key: string; id: string | null; quantity: string; unitType: string; price: string; mrp: string; markup: string; stock: number | null }
let nextKey = 0;
const blankPack = (unitType = 'g'): PackDraft => ({ key: `n${nextKey++}`, id: null, quantity: '', unitType, price: '', mrp: '', markup: '', stock: null });

// Camera shots and big gallery photos are shrunk in the browser first, so the
// upload is quick on mobile data; the server makes the final product image.
async function shrink(file: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/jpeg', 0.9));
}

const field = 'h-11 w-full rounded-lg border border-line bg-black px-3 outline-none focus:border-fg disabled:opacity-50';
const label = 'mb-1.5 block text-xs font-medium text-muted';

export function ProductEditor({ product, options, defaultStoreId, onClose, onSaved }: {
  product: CatalogueProduct | null; options: Options; defaultStoreId: string;
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const isNew = !product;
  const live = product?.status === 'approved';
  // Editors see what they last sent, including a change still waiting for admin.
  const [name, setName] = useState(product?.pendingName ?? product?.name ?? '');
  const [photos, setPhotos] = useState<string[]>(product?.pendingPhotos ?? product?.photos ?? []);
  const [storeId, setStoreId] = useState(product?.storeId ?? defaultStoreId);
  const [categoryId, setCategoryId] = useState(options.categories.find((c) => c.name === product?.category)?.id ?? '');
  const [subCategoryId, setSubCategoryId] = useState(product?.subCategoryId ?? '');
  const [packs, setPacks] = useState<PackDraft[]>(() => product?.packs.length
    ? product.packs.map((p) => ({ key: p.id, id: p.id, quantity: String(p.quantity), unitType: p.unitType, price: String(p.price), mrp: p.mrp == null ? '' : String(p.mrp), markup: p.markup ? String(p.markup) : '', stock: p.stock }))
    : [blankPack()]);
  const [uploading, setUploading] = useState(0);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const deviceCamera = useRef<HTMLInputElement>(null);

  const subs = options.subCategories.filter((s) => s.category_id === categoryId);
  const room = MAX_PHOTOS - photos.length - uploading;
  const nameChanged = live && name.trim() !== product!.name;
  const photosChanged = live && JSON.stringify(photos) !== JSON.stringify(product!.photos);

  async function upload(files: Blob[]) {
    const batch = files.slice(0, Math.max(0, room));
    if (!batch.length) return;
    setError('');
    setUploading((n) => n + batch.length);
    for (const file of batch) {
      try {
        const body = new FormData();
        body.append('file', await shrink(file), 'photo.jpg');
        const { url } = await api<{ url: string }>('/api/upload/card', { method: 'POST', body });
        setPhotos((p) => (p.length < MAX_PHOTOS ? [...p, url] : p));
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  function makeCover(url: string) {
    setPhotos((p) => [url, ...p.filter((u) => u !== url)]);
  }

  function setPack(key: string, patch: Partial<PackDraft>) {
    setPacks((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = JSON.stringify({
        storeId, name, photos, categoryId, subCategoryId: subCategoryId || null,
        packs: packs.map((p) => ({ id: p.id, quantity: p.quantity, unitType: p.unitType, price: p.price, mrp: p.mrp || null, markup: p.markup || null })),
      });
      if (isNew) {
        await api('/api/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
        onSaved('Sent for approval. The product appears in the app once admin approves it.');
      } else {
        const { queued } = await api<{ queued: string[] }>(`/api/products/${product!.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
        onSaved(queued.length ? `Saved. ${queued.map((q) => (q === 'name' ? 'Name' : 'Photos')).join(' and ')} sent for admin approval.` : 'Saved.');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-center bg-black/70 sm:items-center sm:p-6">
      <form onSubmit={save} className="flex h-dvh w-full flex-col bg-surface sm:h-auto sm:max-h-[92dvh] sm:max-w-2xl sm:rounded-xl sm:border sm:border-line">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 pt-[max(12px,env(safe-area-inset-top))] pb-3 sm:pt-3">
          <div className="min-w-0">
            <h2 className="font-semibold">{isNew ? 'Add product' : 'Edit product'}</h2>
            <StatusLine product={product} />
          </div>
          <button type="button" onClick={onClose} className="h-9 shrink-0 rounded-lg border border-line px-3 text-sm text-muted">Close</button>
        </div>

        <div className="flex-1 space-y-7 overflow-y-auto overscroll-contain px-4 py-5">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Photos <span className="tabular font-normal text-muted">{photos.length}/{MAX_PHOTOS}</span></h3>
              {photosChanged && <ReviewTag />}
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {photos.map((url, i) => (
                <div key={url} className="relative aspect-[10/13] overflow-hidden rounded-lg bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Photo ${i + 1}`} className="h-full w-full object-contain" />
                  <div className="absolute inset-x-0 bottom-0 flex border-t border-line bg-black/95 text-[11px]">
                    {i === 0
                      ? <span className="flex h-7 flex-1 items-center justify-center font-medium">Cover</span>
                      : <button type="button" onClick={() => makeCover(url)} className="h-7 flex-1 text-muted">Set cover</button>}
                    <button type="button" onClick={() => setPhotos((p) => p.filter((u) => u !== url))} className="h-7 flex-1 border-l border-line text-danger">Remove</button>
                  </div>
                </div>
              ))}
              {Array.from({ length: uploading }, (_, i) => (
                <div key={`u${i}`} className="flex aspect-[10/13] items-center justify-center rounded-lg border border-line text-xs text-muted">Uploading…</div>
              ))}
              {room > 0 && (
                <div className="flex aspect-[10/13] flex-col gap-2">
                  <button type="button" onClick={() => setCamera(true)} className="flex-1 rounded-lg border border-dashed border-line-strong text-sm font-medium">Camera</button>
                  <button type="button" onClick={() => fileInput.current?.click()} className="h-10 rounded-lg border border-line text-sm text-muted">Upload</button>
                </div>
              )}
            </div>
            <p className="mt-2 text-xs text-muted">Up to {MAX_PHOTOS} photos. The cover is shown first in the app.</p>
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden
              onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ''; }} />
            <input ref={deviceCamera} type="file" accept="image/*" capture="environment" hidden
              onChange={(e) => { upload([...(e.target.files ?? [])]); e.target.value = ''; }} />
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <span className={`${label} flex items-center justify-between`}>Product name {nameChanged && <ReviewTag />}</span>
              <input required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Whole Wheat Atta" className={field} aria-label="Product name" />
            </div>
            <label>
              <span className={label}>Store</span>
              <select required value={storeId} onChange={(e) => setStoreId(e.target.value)} disabled={!isNew} className={field}>
                <option value="">Select store</option>
                {options.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </label>
            <label>
              <span className={label}>Category</span>
              <select required value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setSubCategoryId(''); }} className={field}>
                <option value="">Select category</option>
                {options.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            {subs.length > 0 && (
              <label className="sm:col-span-2">
                <span className={label}>Subcategory (optional)</span>
                <select value={subCategoryId} onChange={(e) => setSubCategoryId(e.target.value)} className={field}>
                  <option value="">None</option>
                  {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            )}
          </section>

          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="text-sm font-semibold">Quantities and prices</h3>
              <span className="tabular text-xs text-muted">{packs.length}/{MAX_PACKS}</span>
            </div>
            <div className="space-y-2">
              {packs.map((p, i) => (
                <div key={p.key} className="rounded-lg border border-line p-3">
                  <div className="mb-2 flex items-center justify-between text-xs text-muted">
                    <span>{i === 0 ? 'Main quantity' : `Quantity ${i + 1}`}{p.stock != null && ` · ${p.stock} in stock`}</span>
                    {packs.length > 1 && (
                      <button type="button" onClick={() => setPacks((list) => list.filter((x) => x.key !== p.key))} className="h-7 px-1 text-danger">Remove</button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_88px]">
                    <label>
                      <span className={label}>Quantity</span>
                      <input required inputMode="decimal" value={p.quantity} onChange={(e) => setPack(p.key, { quantity: e.target.value })} placeholder="500" className={`${field} tabular`} />
                    </label>
                    <label>
                      <span className={label}>Unit</span>
                      <select value={p.unitType} onChange={(e) => setPack(p.key, { unitType: e.target.value })} className={field}>
                        {UNITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    <label>
                      <span className={label}>Store price (₹)</span>
                      <input inputMode="decimal" value={p.price} onChange={(e) => setPack(p.key, { price: e.target.value })} placeholder="Or MRP" className={`${field} tabular`} />
                    </label>
                    <label>
                      <span className={label}>MRP (₹)</span>
                      <input inputMode="decimal" value={p.mrp} onChange={(e) => setPack(p.key, { mrp: e.target.value })} placeholder="Optional" className={`${field} tabular`} />
                    </label>
                    <label>
                      <span className={label}>Our extra (₹)</span>
                      <input inputMode="decimal" value={p.markup} onChange={(e) => setPack(p.key, { markup: e.target.value })} placeholder="0" className={`${field} tabular`} />
                    </label>
                  </div>
                  <PackPriceLine pack={p} />
                </div>
              ))}
            </div>
            {packs.length < MAX_PACKS && (
              <button type="button" onClick={() => setPacks((list) => [...list, blankPack(list[list.length - 1]?.unitType)])}
                className="mt-2 h-11 w-full rounded-lg border border-dashed border-line-strong text-sm font-medium">
                Add another quantity
              </button>
            )}
          </section>

          <p className="border-l-2 border-line-strong pl-3 text-xs leading-relaxed text-muted">
            {isNew
              ? 'New products stay hidden from customers until admin approves them.'
              : live
                ? 'Quantities, prices and category update in the app right away. A new name or new photos wait for admin approval.'
                : 'This product is not live yet. Your changes go to admin with it.'}
          </p>
        </div>

        <div className="border-t border-line px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:pb-3">
          {error && <p role="alert" className="mb-2 text-sm text-danger">{error}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-12 flex-1 rounded-lg border border-line text-sm font-medium sm:flex-none sm:px-6">Cancel</button>
            <button disabled={busy || uploading > 0 || photos.length === 0} className="h-12 flex-[2] rounded-lg bg-fg text-sm font-semibold text-black disabled:opacity-30 sm:ml-auto sm:flex-none sm:px-8">
              {busy ? 'Saving…' : isNew ? 'Send for approval' : 'Save changes'}
            </button>
          </div>
        </div>
      </form>

      {camera && (
        <CameraCapture
          onClose={() => setCamera(false)}
          onFallback={() => { setCamera(false); deviceCamera.current?.click(); }}
          onShot={(blob) => { setCamera(false); upload([blob]); }}
        />
      )}
    </div>
  );
}

function StatusLine({ product }: { product: CatalogueProduct | null }) {
  if (!product) return <p className="text-xs text-muted">Hidden until admin approves</p>;
  const [text, tone] = product.status === 'pending' ? ['Awaiting admin approval', 'text-warn']
    : product.status === 'rejected' ? ['Rejected. Edit and save to send it again.', 'text-danger']
    : product.pendingName || product.pendingPhotos ? ['Live · a change is in review', 'text-warn'] : ['Live in the app', 'text-muted'];
  return <p className={`truncate text-xs ${tone}`}>{text}</p>;
}

// What the customer sees for this pack, updated as the fields change.
function PackPriceLine({ pack }: { pack: PackDraft }) {
  const price = parseAmount(pack.price);
  const mrp = parseAmount(pack.mrp);
  const markup = parseAmount(pack.markup);
  const result = packPrice(price, mrp, markup);
  if (!result) return <p className="mt-2 text-xs text-muted">Enter a store price or MRP to see the final price.</p>;
  const problem = mrp != null && mrp > 0 && price != null && price > mrp ? 'MRP must be at least the store price.' : null;
  return (
    <div className="mt-2 rounded-lg bg-black/60 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="text-muted">Final price <span className="tabular text-sm font-semibold text-fg">{rupees(result.finalPrice)}</span></span>
        <span className="text-muted">MRP{' '}
          {result.mrp == null ? <span>not set</span>
            : <span className={`tabular text-sm ${result.mrp > result.finalPrice ? 'line-through' : 'text-fg'}`}>{rupees(result.mrp)}</span>}
        </span>
      </div>
      <p className={`mt-1 tabular ${problem || result.capped ? 'text-danger' : 'text-muted'}`}>
        {problem ?? `Store gets ${rupees(result.storePrice)} · we keep ${rupees(result.kept)}${result.capped ? ' (capped at MRP)' : ''}`}
        {!problem && !(price != null && price > 0) && ' · store price blank, sells at MRP'}
      </p>
    </div>
  );
}

function ReviewTag() {
  return <span className="text-[11px] font-medium text-warn">Needs approval</span>;
}
