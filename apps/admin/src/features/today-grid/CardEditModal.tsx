'use client';

// Edit one card or hero version. Errors come from the shared validateConfig
// (the same check the server runs on save), so what passes here passes there.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from '@/components/icons';
import { ProductPinPicker } from '@/components/home/ProductPinPicker';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { fetchCategories } from '@/lib/supabase/categories';
import { fetchAllSubCategoryOptions, type SubCategoryOption } from '@/lib/supabase/subcategories';
import {
  ACCENT_PRESETS, contrastRatio, fill, heroUsesCarousel, ITEM_FACTS, MIN_TAG_CONTRAST, validateConfig,
  type CardTarget, type ConfigError, type ItemConfig, type ItemId,
} from '@/lib/home/todayGrid';
import type { Product } from '@/lib/types';
import { MiniCard } from './MiniCard';
import { HeroProductEditor } from './HeroProductEditor';
import { heroProductPrices } from './heroProductPrices';
import { CardPageEditor } from './CardPageEditor';
import { ACTION_LABELS } from './targetLabel';

const field = 'w-full rounded-lg border border-border bg-canvas px-2.5 py-1.5 text-sm text-ink';
const SAMPLE = { min: '25', pct: '20', total: '6', time: '6:40 AM', cutoff: '4 AM', festival: 'Deepavali' };

function FieldErrors({ errors }: { errors: ConfigError[] }) {
  return <>{errors.map((e) => <p key={e.message} className="mt-1 text-xs text-danger">{e.message}{e.suggestion ? ` Try: ${e.suggestion}.` : ''}</p>)}</>;
}
function Count({ value, max }: { value: string; max: number }) {
  return <span className={`text-[10px] ${value.length > max ? 'text-danger' : 'text-muted'}`}>{value.length}/{max}</span>;
}

export function CardEditModal({ id, item, onClose, onApply }: { id: ItemId; item: ItemConfig; onClose: () => void; onApply: (item: ItemConfig) => void }) {
  const [draft, setDraft] = useState<ItemConfig>(item);
  const [uploads, setUploads] = useState<Record<string, boolean>>({});
  const imageUploading = Object.values(uploads).some(Boolean);
  const setUploading = (slot: string, active: boolean) => setUploads(previous => ({ ...previous, [slot]: active }));
  const [products, setProducts] = useState<Product[]>([]);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [subcategories, setSubcategories] = useState<SubCategoryOption[]>([]);
  const facts = ITEM_FACTS[id];
  const supported = facts.placeholders.filter((p) => p !== 'festival');

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/products', { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('Could not load products. Reopen this editor to retry.');
      return response.json() as Promise<Product[]>;
    }).then(rows => { if (!controller.signal.aborted) setProducts(rows); }, error => {
      if (!controller.signal.aborted) setProductsError(error instanceof Error ? error.message : 'Could not load products.');
    });
    void fetchCategories().then((rows) => setCategories(rows.map((c) => c.name)), () => {});
    void fetchAllSubCategoryOptions().then(setSubcategories, () => {});
    return () => controller.abort();
  }, []);

  const errors = useMemo(() => validateConfig({ items: { [id]: draft } }).errors, [id, draft]);
  const errorFor = (fieldName: string) => errors.filter((e) => e.path === `items.${id}.${fieldName}`);
  const ratio = contrastRatio(draft.accent, draft.tagText);
  const set = (patch: Partial<ItemConfig>) => setDraft(previous => ({ ...previous, ...patch }));
  const setTarget = (target: CardTarget) => set({ target });
  // Preview uses uploaded artwork only, just like the customer grid.
  const picks = draft.images.mode === 'picked' ? draft.images.productIds.map((pid) => products.find((p) => p.id === pid)).filter((p): p is Product => !!p) : [];
  const customPhotos = draft.images.mode === 'picked' ? draft.images.photos ?? {} : {};
  const customPicks = picks.filter((p) => !!customPhotos[p.id]);
  const carousel = facts.type === 'hero' && heroUsesCarousel(draft);
  const previewPhotos = !carousel && draft.imageUrl ? [draft.imageUrl] : customPicks.map((p) => customPhotos[p.id]!);
  const firstPrices = carousel && customPicks[0] ? heroProductPrices(customPicks[0]) : null;
  const overrides = draft.images.mode === 'picked' && customPicks[0] ? draft.images.displayPrices?.[customPicks[0].id] : undefined;
  const previewPrice = firstPrices ? { amount: overrides?.price ?? firstPrices.price, mrp: overrides?.mrp ?? firstPrices.discountMrp } : undefined;


  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/20" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-labelledby="card-edit-title" className="card relative flex max-h-[90vh] w-full max-w-3xl animate-rise flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div><h2 id="card-edit-title" className="text-base font-semibold text-ink">{item.title}</h2><p className="text-xs text-muted">{facts.type} · {facts.rule}</p></div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-muted hover:bg-canvas"><X size={18} /></button>
        </div>
        <div className="grid flex-1 gap-6 overflow-y-auto p-5 md:grid-cols-[1fr_180px]">
          <div className="flex flex-col gap-4 text-sm">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-muted">Display mode</span>
              <select className={field} value={draft.displayMode ?? 'automatic'} onChange={event => set({ displayMode: event.target.value as 'automatic' | 'manual' })}>
                <option value="automatic">Automatic · follow stock rules</option>
                <option value="manual">Manual display · show in scheduled slots</option>
              </select>
              <span className="text-[11px] text-muted">Manual display shows this enabled card in its scheduled slots even without qualifying stock. It uses the fallback tag when live numbers are unavailable. Product availability and delivery coverage stay unchanged.</span>
              <FieldErrors errors={errorFor('displayMode')} />
            </label>
            <label className="flex flex-col gap-1"><span className="flex justify-between text-xs font-medium text-muted">Title <Count value={draft.title} max={24} /></span>
              <input className={field} value={draft.title} onChange={(e) => set({ title: e.target.value })} /><FieldErrors errors={errorFor('title')} /></label>
            <label className="flex flex-col gap-1"><span className="flex justify-between text-xs font-medium text-muted">Line (screen readers only; cards show the title) <Count value={draft.line} max={40} /></span>
              <input className={field} value={draft.line} onChange={(e) => set({ line: e.target.value })} /><FieldErrors errors={errorFor('line')} /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1"><span className="text-xs font-medium text-muted">Tag</span>
                <input className={field} value={draft.tag} onChange={(e) => set({ tag: e.target.value })} />
                <span className="flex flex-wrap gap-1">{supported.length ? supported.map((p) => (
                  <button key={p} type="button" onClick={() => set({ tag: `${draft.tag}{${p}}` })} className="rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink">{`{${p}}`}</button>
                )) : <span className="text-[10px] text-muted">No live numbers for this card</span>}</span><FieldErrors errors={errorFor('tag')} /></label>
              <label className="flex flex-col gap-1"><span className="text-xs font-medium text-muted">Fallback tag (no number)</span>
                <input className={field} value={draft.fallbackTag} onChange={(e) => set({ fallbackTag: e.target.value })} /><FieldErrors errors={errorFor('fallbackTag')} /></label>
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-muted">Accent (tag + 10% image tint; cards stay white)</p>
              <div className="flex flex-wrap items-center gap-1.5">
                {ACCENT_PRESETS.map((hex) => (
                  <button key={hex} type="button" onClick={() => set({ accent: hex })} aria-label={hex} title={hex}
                    className={`h-6 w-6 rounded-full border-2 ${draft.accent.toUpperCase() === hex ? 'border-ink' : 'border-transparent'}`} style={{ background: hex }} />
                ))}
                <input className="w-24 rounded-lg border border-border bg-canvas px-2 py-1 font-mono text-xs" value={draft.accent} onChange={(e) => set({ accent: e.target.value })} aria-label="Custom accent" />
              </div>
              <div className="mt-2 flex items-center gap-3 text-xs">
                <span className="text-muted">Tag text</span>
                {(['#FFFFFF', '#FFD84D'] as const).map((c) => (
                  <label key={c} className="flex items-center gap-1"><input type="radio" checked={draft.tagText === c} onChange={() => set({ tagText: c })} />{c === '#FFFFFF' ? 'White' : 'Yellow #FFD84D'}</label>
                ))}
                <span className={ratio >= MIN_TAG_CONTRAST ? 'text-success' : 'font-semibold text-danger'}>{ratio}:1 {ratio >= MIN_TAG_CONTRAST ? 'OK' : `needs ${MIN_TAG_CONTRAST}:1`}</span>
              </div>
              <FieldErrors errors={errorFor('accent')} /><FieldErrors errors={errorFor('tagText')} />
            </div>
            <div>
              <p className="mb-1 text-xs font-medium text-muted">Tap opens</p>
              <select className={field} value={draft.target.type === 'action' ? `action:${draft.target.id}` : draft.target.type === 'tab' ? `tab:${draft.target.id}` : draft.target.type}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === 'categories') setTarget({ type: 'categories', categories: draft.categories });
                  else if (v === 'subcategory') setTarget({ type: 'subcategory', id: subcategories[0]?.id ?? '' });
                  else if (v === 'products') setTarget({ type: 'products', productIds: [] });
                  else if (v === 'brands') setTarget({ type: 'brands' });
                  else if (v.startsWith('tab:')) setTarget({ type: 'tab', id: v.slice(4) as 'fresh' });
                  else setTarget({ type: 'action', id: v.slice(7) as 'add-usuals' });
                }}>
                <option value="categories">Categories</option><option value="subcategory">Sub-category</option><option value="products">Pinned products</option>
                <option value="brands">Local brands list</option><option value="tab:fresh">Fresh tab</option><option value="tab:udupi">Udupi tab</option>
                {Object.entries(ACTION_LABELS).map(([key, label]) => <option key={key} value={`action:${key}`}>{label}</option>)}
              </select>
              {draft.target.type === 'subcategory' && (
                <select className={`${field} mt-2`} value={draft.target.id} onChange={(e) => setTarget({ type: 'subcategory', id: e.target.value })}>
                  {subcategories.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              )}
              {draft.target.type === 'products' && (
                <div className="mt-2"><ProductPinPicker productIds={draft.target.productIds} products={products} capacity={30} onChange={(ids) => setTarget({ type: 'products', productIds: ids })} /></div>
              )}
              <FieldErrors errors={errorFor('target')} />
            </div>
            {facts.check === 'categories' || facts.check === 'storeOpen' ? (
              <label className="flex flex-col gap-1"><span className="text-xs font-medium text-muted">Categories this card counts (data rule)</span>
                <select multiple className={`${field} h-28`} value={draft.categories}
                  onChange={(e) => set({ categories: [...e.target.selectedOptions].map((o) => o.value) })}>
                  {[...new Set([...draft.categories, ...categories])].map((name) => <option key={name} value={name}>{name}</option>)}
                </select></label>
            ) : null}
            {facts.type === 'hero' && <>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted">Hero content</span>
                <select className={field} value={carousel ? 'products' : 'image'} onChange={event => {
                  const heroContent = event.target.value as 'image' | 'products';
                  set({ heroContent, ...(heroContent === 'products' && draft.images.mode !== 'picked' ? { images: { mode: 'picked', productIds: [] } } : heroContent === 'image' && draft.images.mode === 'picked' && !draft.images.productIds.length ? { images: { mode: 'auto' } } : {}) });
                }}>
                  <option value="image">Static image</option>
                  <option value="products">Product carousel · up to 4 slides</option>
                </select>
                <span className="text-[11px] text-muted">Your static artwork is kept when switching to a carousel. Each slide can have its own display selling price and MRP. These settings do not change checkout prices.</span>
                <FieldErrors errors={errorFor('heroContent')} />
              </label>
              {carousel && <>
                {productsError && <p role="alert" className="text-xs text-danger">{productsError}</p>}
                <HeroProductEditor id={id} images={draft.images} products={products} onChange={images => set({ images })} onUploadingChange={setUploading}
                  onProductUpdated={product => setProducts(previous => previous.some(row => row.id === product.id) ? previous.map(row => row.id === product.id ? product : row) : [...previous, product])} />
                <FieldErrors errors={errorFor('images')} />
              </>}
            </>}
            {(facts.type !== 'hero' || !carousel) && <div>
              <p className="mb-1 text-xs font-medium text-muted">{facts.type === 'hero' ? 'Main card image' : 'Card image'}</p>
              <p className="mb-2 text-[11px] text-muted">Upload your own artwork. It appears on this home card without changing its background or composition. No automatic product photo is used. After uploading, click Apply to draft, then Save draft and Publish on the Today on Gloceries page.</p>
              <div className="flex items-center gap-3">
                <ProductImageUpload key={draft.imageUrl ?? 'card-image'} imageUrl={draft.imageUrl ?? undefined} bucket="appsui" small onUploadingChange={active => setUploading('card-image', active)} onChange={(url) => set({ imageUrl: url || null })} />
                {draft.imageUrl && <button type="button" onClick={() => set({ imageUrl: null })} className="rounded-lg border border-border px-2.5 py-1 text-xs text-ink">Remove card image</button>}
              </div>
              <FieldErrors errors={errorFor('imageUrl')} />
              <p className="mt-1 text-[11px] text-muted">{draft.imageUrl ? 'Your uploaded image is used for this card.' : 'No image uploaded: no product photo will be substituted.'}</p>
            </div>}
            <div>
              <p className="mb-1 text-xs font-medium text-muted">Page banner (top of the page this card opens; wide, e.g. 1200×525 px)</p>
              <div className="flex items-center gap-2">
                <ProductImageUpload key={draft.bannerUrl ?? 'none'} imageUrl={draft.bannerUrl ?? undefined} bucket="appsui" small onUploadingChange={active => setUploading('page-banner', active)} onChange={(url) => set({ bannerUrl: url || null })} />
                {draft.bannerUrl
                  ? <button type="button" onClick={() => set({ bannerUrl: null })} className="rounded-lg border border-border px-2.5 py-1 text-xs text-ink">Use the grid header image</button>
                  : <span className="text-[11px] text-muted">None set: the page shows the grid header image.</span>}
              </div>
              <FieldErrors errors={errorFor('bannerUrl')} />
            </div>
            <CardPageEditor value={draft.page} onChange={page => set({ page })} products={products} categories={categories} onUploadingChange={setUploading} />
            <FieldErrors errors={errors.filter(error => error.path.startsWith(`items.${id}.page`))} />
          </div>
          <div className="flex flex-col items-center gap-2">
            <p className="text-xs font-medium text-muted">Preview</p>
            <MiniCard hero={facts.type === 'hero'} title={fill(draft.title, SAMPLE) ?? draft.title} tag={fill(draft.tag, SAMPLE) ?? draft.fallbackTag} line={draft.line}
              accent={draft.accent} tagText={draft.tagText} width={facts.type === 'hero' ? 150 : 140} height={facts.type === 'hero' ? 300 : 190}
              price={facts.type === 'hero' ? previewPrice : undefined} images={previewPhotos} />
            <p className="text-center text-[10px] text-muted">Sample numbers; live values on the phone. Fallback tag: “{draft.fallbackTag}”</p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border p-4">
          {errors.length ? <span className="mr-auto text-xs text-danger">{errors.length} issue{errors.length === 1 ? '' : 's'} to fix</span> : null}
          <button type="button" onClick={onClose} className="rounded-[10px] border border-border px-4 py-2 text-sm font-medium text-ink">Cancel</button>
          <button type="button" disabled={errors.length > 0 || imageUploading} onClick={() => onApply(draft)} className="rounded-[10px] bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-40">{imageUploading ? 'Uploading image…' : 'Apply to draft'}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
