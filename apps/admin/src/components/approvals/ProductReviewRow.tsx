'use client';

// A1 (Products tab) — a product needing a founder decision, either a brand-new
// partner listing (mode 'new' → PATCH /api/products/[id]/approval) or a
// partner-submitted photo swap (mode 'image' → PATCH /api/products/[id]/image-review,
// the same View/Download/Replace/Fit/Edit steps on the queued photos; Edit saves
// through the product PATCH route, which publishes them and clears the queue), or a partner's name/price edit
// to a live product (mode 'changes' → PATCH /api/products/[id]/change-review,
// shown as live → proposed). Same bordered-card + amber-accent shape as
// ApplicationRow so both tabs read the same.

import { useState } from 'react';
import { Check, ImagePlus, Package, Pencil, X } from '@/components/icons';
import clsx from 'clsx';
import { ProductReviewPhotos } from './ProductReviewPhotos';
import { useFitReviewPhotos } from './useFitReviewPhotos';
import { EditProductModal } from '@/components/inventory/EditProductModal';
import { saveProductHomeSections } from '@/components/home/HomeSectionChecklist';
import type { StoreOption } from '@/lib/supabase/products';
import type { Product, ProductVariant } from '@/lib/types';

const UNIT_LABEL: Record<ProductVariant['unitType'], string> = { g: 'g', kg: 'kg', ml: 'ml', l: 'L', pc: 'pc' };

function packLabel(v: ProductVariant): string {
  const mrp = v.originalPrice != null ? ` (MRP ₹${v.originalPrice})` : '';
  return `${v.quantity} ${UNIT_LABEL[v.unitType]} ₹${v.price}${mrp}`;
}

// Live → proposed, only for what the partner actually changed.
function ChangeSummary({ product }: { product: Product }) {
  const changes = product.pendingChanges;
  if (!changes) return null;
  return (
    <div className="mt-1 flex flex-col gap-0.5 text-xs">
      {changes.name && (
        <p className="text-ink">
          <span className="text-muted">Name:</span> {product.name} → <span className="font-semibold">{changes.name}</span>
        </p>
      )}
      {changes.variants && (
        <p className="text-ink">
          <span className="text-muted">Packs:</span> {product.variants.map(packLabel).join(' · ')} →{' '}
          <span className="font-semibold">{changes.variants.map(packLabel).join(' · ')}</span>
        </p>
      )}
      {!changes.variants && changes.price != null && (
        <p className="text-ink">
          <span className="text-muted">Price:</span> ₹{product.price} → <span className="font-semibold">₹{changes.price}</span>
        </p>
      )}
    </div>
  );
}

function Img({ src, className }: { src?: string; className: string }) {
  if (!src) {
    return (
      <span className={clsx(className, 'grid place-items-center bg-accent text-muted')}>
        <Package size={18} />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- same as ProductImageUpload: a Supabase-hosted photo, next/image adds no value here
  return <img src={src} alt="" className={className} />;
}

export function ProductReviewRow({
  product,
  mode,
  stores,
  onDone,
}: {
  product: Product;
  mode: 'new' | 'image' | 'changes';
  // For Edit (the EditProductModal's store picker).
  stores: StoreOption[];
  onDone: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  const queued = mode === 'image';
  // What approving would publish: the new listing's own photos, or the queued
  // ones (without a queued gallery the live extras stay, so they are not listed).
  const reviewUrls = queued ? [product.pendingImageUrl, ...(product.pendingExtraImageUrls ?? [])] : [product.imageUrl, ...(product.extraImageUrls ?? [])];
  const photoFit = useFitReviewPhotos({
    productId: product.id,
    queued,
    urls: reviewUrls,
  });

  async function fitPhotos(approving: boolean) {
    setError(null);
    setBusy(true);
    try {
      return await photoFit.fit(approving);
    } finally {
      setBusy(false);
      if (!approving) onDone();
    }
  }

  // Approve asks for the photo fit first when a photo is not 4:5 yet.
  async function approve() {
    if (mode !== 'changes' && !await fitPhotos(true)) return onDone();
    await call(endpoint, approvalBody);
  }

  // Edit-before-approve. Mode 'new': a brand-new partner product's row IS
  // the pending row (approval_status 'pending'), so the inventory editor writes
  // straight to it through the same full PATCH /api/products/[id] rewrite
  // Inventory uses (packs matched by id, pending photo cleared) — it never
  // touches approval_status, so the product stays pending and the founder still
  // presses Approve after. Mode 'image': the product is already live, so the
  // editor opens on the queued photos and saving publishes them ("Save and
  // approve"). The 'changes' row's proposed values live in pending_changes (a
  // separate queue the editor wouldn't see), so it has no Edit.
  async function saveEdits(updated: Product, homeKeys: string[] | null) {
    const res = await fetch(`/api/products/${product.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
    if (!res.ok) {
      const b = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new Error(b?.error ?? 'Could not save changes.');
    }
    if (homeKeys) await saveProductHomeSections(product.id, homeKeys);
    setEditing(false);
    onDone();
  }

  async function call(url: string, body: unknown) {
    if (busy) return false;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        onDone();
        return true;
      } else {
        const b = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(b?.error ?? 'Could not update this product.');
      }
    } catch {
      setError('Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
    return false;
  }

  const approvalBody = mode === 'new' ? { approve: true } : { action: 'approve' };
  const rejectBody = mode === 'new' ? { approve: false } : { action: 'reject' };
  const endpoint =
    mode === 'new'
      ? `/api/products/${product.id}/approval`
      : mode === 'image'
        ? `/api/products/${product.id}/image-review`
        : `/api/products/${product.id}/change-review`;

  const fitButton = photoFit.count > 0 && (
    <div className="flex flex-col items-start gap-1">
      {photoFit.cropDialog}
      <button type="button" onClick={() => void fitPhotos(false)} disabled={busy}
        className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm font-medium text-ink hover:bg-accent disabled:opacity-40">
        <ImagePlus size={14} />
        {photoFit.count === 1 ? 'Fit photo · 4:5' : `Fit ${photoFit.count} photos · 4:5`}
      </button>
      {photoFit.status && <p role="status" className="text-xs text-muted">{photoFit.status}</p>}
      {photoFit.error && <p role="alert" className="text-xs text-danger">{photoFit.error}</p>}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-amber-100 bg-amber-50/40 p-4 sm:flex-row sm:items-center">
      {mode === 'image' ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col items-center gap-1">
            <Img src={product.imageUrl} className="h-20 w-16 rounded-xl bg-[#F9FAFB] object-contain" />
            <span className="text-[10px] font-medium text-muted">Current</span>
          </div>
          <span className="text-muted">→</span>
        </div>
      ) : mode === 'changes' ? (
        <Img src={product.imageUrl} className="h-16 w-16 shrink-0 rounded-xl object-cover" />
      ) : null}

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{product.name || 'Unnamed product'}</p>
        <p className="truncate text-xs text-muted">{product.storeName}</p>
        {product.submittedBy && <p className="truncate text-xs text-muted">Added by {product.submittedBy}</p>}
        {mode === 'changes' && <ChangeSummary product={product} />}
        {mode === 'new' && (
          <div className="mt-2 space-y-2">
            <p className="text-xs text-muted">
              {product.subCategoryId ? product.category : 'Category / subcategory needs review'}
              {!product.subCategoryId && product.category !== 'Uncategorized' && ` · ${product.category}`}
            </p>
            <ul className="space-y-1 text-xs text-ink">
              {product.variants.map((variant) => (
                <li key={variant.id ?? `${variant.quantity}-${variant.unitType}`}>
                  {packLabel(variant)}
                  {variant.stockQuantity != null && ` · ${variant.stockQuantity} packs in stock`}
                </li>
              ))}
            </ul>
            <ProductReviewPhotos productId={product.id} urls={reviewUrls} busy={busy} onReplace={call} />
            {fitButton}
          </div>
        )}
        {mode === 'image' && (
          <div className="mt-2 space-y-2">
            <ProductReviewPhotos queued productId={product.id} urls={reviewUrls} busy={busy} onReplace={call} />
            {fitButton}
          </div>
        )}
      </div>

      {!!error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex shrink-0 items-center gap-2">
        {mode !== 'changes' && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            disabled={busy}
            className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-sm font-medium text-ink hover:bg-accent disabled:opacity-40"
          >
            <Pencil size={14} />
            Edit
          </button>
        )}
        <button
          type="button"
          onClick={() => call(endpoint, rejectBody)}
          disabled={busy}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-danger hover:bg-red-50 disabled:opacity-40"
          aria-label="Reject"
        >
          <X size={16} />
        </button>
        <button
          type="button"
          onClick={() => void approve()}
          disabled={busy}
          className="flex h-9 items-center gap-1.5 rounded-[10px] bg-brand px-4 text-sm font-semibold text-white disabled:opacity-40 hover:bg-brand-strong"
        >
          <Check size={14} />
          Approve
        </button>
      </div>

      {editing && (
        <EditProductModal
          reviewingPhoto={queued}
          product={queued ? {
            ...product,
            imageUrl: product.pendingImageUrl ?? undefined,
            extraImageUrls: product.pendingExtraImageUrls ?? product.extraImageUrls,
            imageHasAlpha: false,
            originalImageUrl: undefined,
          } : product}
          stores={stores}
          onClose={() => setEditing(false)}
          onSave={saveEdits}
        />
      )}
    </div>
  );
}
