'use client';

// A product in review beside what is already listed. Pick one photo, tick the
// listings that should get it, then approve or reject. mode 'new': a pending
// product. mode 'image': a shop's queued photo for a live product.
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { saveProductHomeSections } from '@/components/home/HomeSectionChecklist';
import { EditProductModal } from '@/components/inventory/EditProductModal';
import { VisibilitySwitch } from '@/components/inventory/VisibilitySwitch';
import { defaultTargets, isBlocked, type Match } from '@/lib/productDuplicates';
import type { StoreOption } from '@/lib/supabase/products';
import type { Product } from '@/lib/types';

const NEW = 'new';
const unit = (u: string) => (u === 'l' ? 'L' : u);
const tierText = { same: 'Same name', similar: 'Similar name', word: 'Shares a word' };
const sizes = (p: Product) => p.variants.map(v => `${v.quantity} ${unit(v.unitType)} ₹${v.originalPrice ?? v.price}`).join(' · ');
const inStock = (p: Product) => {
  const counts = p.variants.flatMap(v => (v.stockQuantity == null ? [] : [v.stockQuantity]));
  const total = counts.reduce((sum, n) => sum + n, 0);
  if (counts.length) return total > 0 ? `In stock: ${total}` : 'Out of stock';
  return p.stockStatus === 'out_of_stock' ? 'Out of stock' : 'Stock not counted';
};

export function ComparePanel({ product, matches: found, mode, needsFit = false, stores, onClose, onDone }: {
  product: Product;
  matches: Match<Product>[];
  mode: 'new' | 'image';
  // The queued photo is not 4:5 yet: fit it on the row before publishing it.
  needsFit?: boolean;
  // For Edit's store picker.
  stores: StoreOption[];
  onClose: () => void;
  onDone: () => void;
}) {
  const newPhoto = mode === 'image' ? product.pendingImageUrl ?? undefined : product.imageUrl;
  // Deleted or rejected here, and approved here, until the reload brings it.
  const [gone, setGone] = useState<Set<string>>(() => new Set());
  const [approved, setApproved] = useState<Set<string>>(() => new Set());
  const [rejecting, setRejecting] = useState<{ id: string; reason: string } | null>(null);
  const matches = found.filter(m => !gone.has(m.product.id))
    .map(m => (approved.has(m.product.id) ? { ...m, product: { ...m.product, approvalStatus: 'approved' as const } } : m));
  const [picked, setSource] = useState(NEW);
  const [editing, setEditing] = useState<Product | null>(null);
  // Live/Hidden as just switched, until the reload brings it.
  const [shown, setShown] = useState<Record<string, boolean>>({});
  // An edit can rename a listing out of the matches.
  const source = matches.some(m => m.product.id === picked) ? picked : NEW;
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(defaultTargets(matches, NEW)));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState<string | null>(null); // the card being deleted
  const blocked = mode === 'new' && isBlocked(product, matches);
  const sourceId = source === NEW ? product.id : source;
  // Exactly what is on screen, so a photo swapped meanwhile is not copied.
  const newGallery = (mode === 'image' ? product.pendingExtraImageUrls : null) ?? product.extraImageUrls ?? [];
  const chosen = matches.find(m => m.product.id === source)?.product;
  const seen = source === NEW ? [newPhoto ?? '', ...newGallery] : [chosen?.imageUrl ?? '', ...(chosen?.extraImageUrls ?? [])];
  const listings = matches.filter(m => m.product.id !== source);
  const already = matches.filter(m => m.product.approvalStatus === 'approved');
  const sameHere = already.filter(m => m.tier === 'same' && m.product.storeId === product.storeId);
  const sameElsewhere = already.filter(m => m.tier === 'same' && m.product.storeId !== product.storeId);
  const alike = already.filter(m => m.tier === 'similar');
  const answer = sameHere.length ? `Yes, this shop already has it (${sameHere.length}).`
    : sameElsewhere.length ? `Yes, another shop already has it: ${[...new Set(sameElsewhere.map(m => m.product.storeName))].join(', ')}.`
      : alike.length ? `Possibly. ${alike.length} approved item${alike.length === 1 ? ' has' : 's have'} a similar name: check the cards marked Similar name.`
        : 'No. Nothing with this name is approved yet.';
  const targets = listings.filter(m => ticked.has(m.product.id)).map(m => m.product.id);

  function choose(id: string) {
    setSource(id);
    setTicked(new Set(defaultTargets(matches, id)));
  }
  const toggle = (id: string) => setTicked(set => { const next = new Set(set); if (!next.delete(id)) next.add(id); return next; });

  // For good, from the database. The server refuses a product that was ever ordered.
  async function remove(id: string) {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/products/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Could not delete it. Please retry.');
      onDone();
      if (id === product.id) return onClose();
      setGone(set => new Set(set).add(id));
      if (source === id) { setSource(NEW); setTicked(new Set(defaultTargets(matches.filter(m => m.product.id !== id), NEW))); }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete it. Please retry.');
    } finally {
      setAsking(null);
      setBusy(false);
    }
  }

  async function save(updated: Product, homeKeys: string[] | null) {
    const response = await fetch(`/api/products/${updated.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updated) });
    if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Could not save changes.');
    if (homeKeys) await saveProductHomeSections(updated.id, homeKeys);
    setEditing(null);
    setTicked(new Set()); // an edit can turn a copy into a different item: tick again
    onDone();
  }

  // Approval does not show a product by itself, so Live or Hidden is set after it.
  async function show(id: string, visible: boolean) {
    const response = await fetch(`/api/products/${id}/visibility`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ visible }) });
    const body = (await response.json().catch(() => ({}))) as { error?: string; customerVisible?: boolean };
    // 409: hiding is switched off for the whole catalogue, so everything is live.
    if (response.status === 409 && visible) return;
    if (!response.ok) throw new Error(`Approved, but not ${visible ? 'made live' : 'hidden'}: ${body.error ?? 'please use the switch.'}`);
    if (visible && !body.customerVisible) throw new Error('Approved, but still hidden. It needs a photo and a price.');
    setShown(all => ({ ...all, [id]: visible }));
  }

  // Approve or reject one waiting product. The one being compared takes the
  // chosen photo (and the ticked listings) with it, saved together.
  async function judge(id: string, verdict: 'live' | 'hidden' | 'reject', reason = 'Already listed') {
    if (busy) return;
    setBusy(true); setError('');
    const main = id === product.id;
    let decided = false;
    try {
      const response = main && verdict !== 'reject'
        ? await fetch('/api/approvals/products/photo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: id, action: 'approve', sourceId, targetIds: targets, expected: seen }) })
        : await fetch(`/api/products/${id}/approval`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ approve: verdict !== 'reject', reason: verdict === 'reject' ? reason : undefined }) });
      if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Could not do that. Please retry.');
      decided = true;
      if (verdict === 'reject') setGone(set => new Set(set).add(id));
      else {
        setApproved(set => new Set(set).add(id));
        await show(id, verdict === 'live');
      }
      if (main) onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not do that. Please retry.');
    } finally {
      setRejecting(null);
      setBusy(false);
      // Last, so the list reloads with the Live/Hidden choice already saved.
      if (decided) onDone();
    }
  }

  // The photo alone: publish a shop's new one, or reject the duplicate and keep a photo.
  async function decidePhoto(action: 'reject' | 'image') {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/approvals/products/photo', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product.id, action, sourceId, targetIds: targets, expected: seen }) });
      if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Could not do that. Please retry.');
      onDone();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not do that. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  const card = (item: Product, id: string, title: string, image: string | undefined, gallery: string[], lines: string[], tag: string) => (
    <div key={id} className={`flex flex-col gap-2 rounded-2xl border p-3 ${source === id ? 'border-brand bg-brand-soft' : 'border-border'}`}>
    <label className="flex flex-1 cursor-pointer flex-col gap-1">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-muted">{tag}</span>
      {image
        // eslint-disable-next-line @next/next/no-img-element -- a stored product photo
        ? <img src={image} alt="" loading="lazy" className="h-40 w-full rounded-xl bg-white object-contain" />
        : <span className="grid h-40 w-full place-items-center rounded-xl bg-accent text-xs text-muted">No photo</span>}
      {gallery.length > 0 && (
        <span className="flex flex-wrap gap-1">
          {/* eslint-disable-next-line @next/next/no-img-element -- stored product photos */}
          {gallery.map(url => <img key={url} src={url} alt="" loading="lazy" className="h-12 w-10 rounded bg-white object-contain" />)}
        </span>
      )}
      <span className="text-sm font-semibold text-ink">{title}</span>
      {lines.map(line => <span key={line} className="text-xs text-muted">{line}</span>)}
      <span className="mt-1 flex items-center gap-2 text-xs font-medium text-ink">
        <input type="radio" name="photo" checked={source === id} disabled={!image || busy} onChange={() => choose(id)} />
        Use this photo
      </span>
    </label>
      <span className={`text-xs font-semibold ${inStock(item) === 'Out of stock' ? 'text-danger' : 'text-ink'}`}>{inStock(item)}</span>
      {item.approvalStatus === 'approved' || approved.has(item.id) || !item.approvalStatus ? (
        <span className="self-start">
          <VisibilitySwitch product={{ ...item, customerVisible: shown[item.id] ?? item.customerVisible }}
            onChange={visible => { setShown(all => ({ ...all, [item.id]: visible })); onDone(); }} />
        </span>
      ) : rejecting?.id === item.id ? (
        <span className="flex flex-col gap-2 border-t border-border pt-2 text-xs">
          <input autoFocus value={rejecting.reason} maxLength={500} aria-label="Why reject it (the editor sees this)"
            onChange={e => setRejecting({ id: item.id, reason: e.target.value })} className="h-8 rounded-lg border border-border bg-canvas px-2 text-ink" />
          <span className="flex items-center gap-3">
            <button type="button" disabled={busy || !rejecting.reason.trim()} onClick={() => void judge(item.id, 'reject', rejecting.reason.trim())} className="rounded-full bg-danger px-3 py-1 font-semibold text-white disabled:opacity-40">Reject</button>
            <button type="button" disabled={busy} onClick={() => setRejecting(null)} className="text-muted underline">Cancel</button>
          </span>
        </span>
      ) : (
        <span className="flex flex-col gap-1.5 border-t border-border pt-2 text-xs font-semibold">
          <span className="text-[11px] text-muted">Waiting. Not in the app until approved.</span>
          {item.id === product.id && !blocked && targets.length > 0 && (
            <span className="text-[11px] text-amber-700">Approving also puts the chosen photo on {targets.length} ticked listing{targets.length === 1 ? '' : 's'} below.</span>
          )}
          {!(item.id === product.id && blocked) && (
            <span className="flex gap-1.5">
              {(['live', 'hidden'] as const).map(as => (
                <button key={as} type="button" disabled={busy || (item.id === product.id ? source === NEW && !newPhoto : !item.imageUrl)} onClick={() => void judge(item.id, as)}
                  className={`h-8 flex-1 rounded-full disabled:opacity-40 ${as === 'live' ? 'bg-brand text-white' : 'border border-border text-ink'}`}>
                  {as === 'live' ? 'Approve, live' : 'Approve, hidden'}
                </button>
              ))}
            </span>
          )}
          <button type="button" disabled={busy} onClick={() => setRejecting({ id: item.id, reason: 'Already listed' })} className="h-8 rounded-full border border-border text-danger disabled:opacity-40">Reject</button>
        </span>
      )}
      {(id !== NEW || mode === 'new') && (asking === id ? (
        <span className="flex flex-wrap items-center gap-2 border-t border-border pt-2 text-xs">
          <span className="w-full font-medium text-danger">Delete from the database? This cannot be undone.</span>
          <button type="button" disabled={busy} onClick={() => void remove(id === NEW ? product.id : id)} className="rounded-full bg-danger px-3 py-1 font-semibold text-white disabled:opacity-40">Yes, delete</button>
          <button type="button" disabled={busy} onClick={() => setAsking(null)} className="text-muted underline">Keep</button>
        </span>
      ) : (
        <span className="flex items-center justify-between gap-3 text-xs font-semibold">
          <button type="button" disabled={busy} onClick={() => setEditing(item)} className="text-ink underline disabled:opacity-40">Edit</button>
          <button type="button" disabled={busy} onClick={() => setAsking(id)} className="text-danger underline disabled:opacity-40">Delete product</button>
        </span>
      ))}
    </div>
  );

  const button = 'h-10 rounded-full px-4 text-sm font-semibold disabled:opacity-40';

  // On the body: the page's cards would otherwise clip a fixed layer.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={`Compare ${product.name}`}>
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col gap-4 overflow-y-auto rounded-3xl bg-card p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-ink">{product.name} · {product.storeName}</h3>
          <button type="button" onClick={onClose} disabled={busy} className="text-sm text-muted underline">Close</button>
        </div>
        {mode === 'new' && (
          <p className={`rounded-2xl px-4 py-3 text-sm ${blocked ? 'bg-red-50 text-danger' : 'bg-accent text-ink'}`}>
            <span className="font-semibold">Already in your admin? </span>{answer}
            {blocked && ' The new one cannot be approved: keep one photo and reject it.'}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {card(product, NEW, product.name, newPhoto, newGallery, [product.storeName, sizes(product)], mode === 'image' ? 'New photo' : 'Waiting for approval')}
          {matches.map(m => card(m.product, m.product.id, m.product.name, m.product.imageUrl, m.product.extraImageUrls ?? [],
            [`${m.product.storeName}${m.product.approvalStatus === 'approved' ? '' : ` · ${m.product.approvalStatus}`}`, sizes(m.product),
              ...(m.product.imageUrl && m.product.imageUrl === newPhoto ? ['Same photo file'] : [])],
            tierText[m.tier]))}
        </div>

        {listings.length > 0 && (
          <fieldset className="flex flex-col gap-1 rounded-2xl border border-border p-3">
            <legend className="px-1 text-xs font-semibold text-ink">Also put the chosen photo on</legend>
            {listings.map(m => (
              <label key={m.product.id} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={ticked.has(m.product.id)} disabled={busy} onChange={() => toggle(m.product.id)} />
                {m.product.name} · {m.product.storeName}
              </label>
            ))}
            <p className="text-xs text-muted">Ticked listings lose their current photos. The old ones are kept in the database.</p>
          </fieldset>
        )}

        {(error || busy || mode === 'image' || targets.length > 0) && (
          <div className="sticky -bottom-5 -mx-5 -mb-5 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-card px-5 py-3">
            {needsFit && source === NEW && <p className="text-sm text-amber-700">Fit the new photo to 4:5 first, using the button on its row.</p>}
            {error && <p role="alert" className="mr-auto text-sm font-medium text-danger">{error}</p>}
            {busy && <span role="status" className="text-sm text-muted">Saving…</span>}
            {mode === 'new' && targets.length > 0 && (
              <button type="button" disabled={busy} onClick={() => void decidePhoto('reject')} className={`${button} border border-border text-danger`}>
                Reject new, put photo on {targets.length} listing{targets.length === 1 ? '' : 's'}
              </button>
            )}
            {mode === 'image' && (
              <button type="button" disabled={busy || (source === NEW && (!newPhoto || needsFit))} onClick={() => void decidePhoto('image')} className={`${button} bg-brand text-white`}>
                Use this photo{targets.length ? ` (+${targets.length} listing${targets.length === 1 ? '' : 's'})` : ''}
              </button>
            )}
          </div>
        )}
      </div>
      {editing && <EditProductModal product={editing} stores={stores} onClose={() => setEditing(null)} onSave={save} />}
    </div>,
    document.body,
  );
}
