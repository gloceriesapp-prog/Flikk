'use client';

// Home Sections — controls the customer Home "All" tab (home_sections,
// migration 058). Per section: show/hide, reorder (↑/↓), rename the heading,
// a subtitle, a background color, and an optional schedule. Product rails
// (Trending, Most Bought, the deal rows, Everyday Essentials) and sections you
// create here take hand-picked products: pins fill the first cards in your
// order, the automatic feed fills the rest unless "Only show my picks" is on
// (migration 20261027150000). Save writes the layout (PUT /api/home-sections)
// and then each changed product list (PUT /api/home-sections/products).

import { useCallback, useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import type { AppContent } from '@/lib/appContentValidation';
import { HomeSectionHeadingFields } from '@/features/section-headings/HomeSectionHeadingFields';
import { saveHeadingChanges } from '@/features/section-headings/saveHeadingChanges';
import { homeSectionHeadingDraft, headingChangesForPatch } from '@/features/section-headings/homeSectionHeadingDraft';
import { ArrowDown, ArrowUp, Plus, Trash2 } from '@/components/icons';
import { ProductPinPicker } from '@/components/home/ProductPinPicker';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { confirmAction, toast } from '@/components/ui/Toast';
import { acceptsPins, isoToScheduleInput, pinCapacity } from '@/lib/homeSectionPins';
import { fetchCategories } from '@/lib/supabase/categories';
import type { Category, Product } from '@/lib/types';
import { defaultHomeBanner, supportsHomeBanner, homeProductLayout, isHomeProductLayout, type HomeProductLayout } from '../../../../../../packages/home-content/sectionLayout.js';

interface HomeSection {
  heading_image_url?: string;
  heading_see_all?: boolean;
  key: string;
  title: string | null;
  subtitle: string | null;
  enabled: boolean;
  sort_index: number;
  bg_color: string | null;
  banner_image_url?: string | null;
  display_layout: HomeProductLayout | null;
  is_custom: boolean;
  pinned_only: boolean;
  use_premium_images: boolean;
  starts_at: string | null;
  ends_at: string | null;
  product_ids: string[];
  source_category_id?: string | null;
}

// Friendly names + the component's own default heading (shown as the input
// placeholder so the founder sees what "leave blank" falls back to).
const SECTION_META: Record<string, { label: string; defaultTitle: string }> = {
  'new-for-you': { label: 'New for you products', defaultTitle: 'New for you' },
  'quick-categories': { label: 'Quick categories', defaultTitle: 'Quick categories (heading hidden when first)' },
  'everyday-dairy': { label: 'Our Local Favourites', defaultTitle: 'Our Local Favourites' },
  'festival-greeting': { label: 'Festival Greeting', defaultTitle: '(managed in Festival Greeting)' },
  'festival-picks': { label: 'Festival Section products', defaultTitle: '(the Festival Section title)' },
  seasonal: { label: 'Seasonal Section', defaultTitle: '(no heading)' },
  'nearby-stores': { label: 'Nearby Stores', defaultTitle: 'Nearby Stores' },
  'welcome-banner': { label: 'Welcome banner (always below Namma Brands; image in App content)', defaultTitle: '(the welcome image)' },
  'namma-brands': { label: 'Namma Brands (always above the welcome card; cards in Namma Brands)', defaultTitle: '(header image)' },
  preorders: { label: 'Pre-orders (products marked Pre-order only)', defaultTitle: 'Pre-order now' },
  trending: { label: 'Trending', defaultTitle: 'Popular This Week' },
  'most-bought': { label: 'Most Bought', defaultTitle: 'Most Bought Near You' },
  'category-sections': { label: 'Category Sections', defaultTitle: '(per-category titles)' },
  'deals-for-you': { label: 'Deals for You', defaultTitle: 'Everyday Savings' },
  'top-rated-stores': { label: 'Top Rated Stores', defaultTitle: 'Top Rated Stores Near You' },
  'deals-section': { label: 'Deals Section', defaultTitle: '(own layout)' },
  'todays-best-deals': { label: "Today's Best Deals", defaultTitle: 'Today’s Best Deals' },
  'price-drops': { label: 'Price Drops', defaultTitle: 'Biggest Price Drops' },
  'everyday-essentials': { label: 'Daily Essentials', defaultTitle: 'Daily Essentials' },
  'new-on-gloceries': { label: 'New on Gloceries', defaultTitle: 'New on Gloceries' },
  'brand-footer': { label: 'Brand Footer', defaultTitle: '(no heading)' },
};

function labelFor(section: HomeSection) {
  if (section.is_custom) return section.title || 'New section';
  return SECTION_META[section.key]?.label ?? section.key;
}

const fromServer = (rows: HomeSection[], copy: Record<string, string> = {}) => rows.map((row) => {
  return { ...homeSectionHeadingDraft(row, copy),
    starts_at: isoToScheduleInput(row.starts_at), ends_at: isoToScheduleInput(row.ends_at) };
});
const supportsHeading = (key: string) => !['welcome-banner', 'namma-brands', 'today-grid', 'festival-greeting', 'brand-footer', 'category-sections', 'deals-section'].includes(key);

const LAYOUT_OPTIONS = [
  { value: 'horizontal', label: 'Horizontal scroll · 7 cards' },
  { value: 'grid', label: '3 per row · 6 cards' },
] as const;

const inputClass = 'w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-ink';

export default function HomeSectionsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [savedPins, setSavedPins] = useState<Record<string, string[]>>({});
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [openPicker, setOpenPicker] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newLayout, setNewLayout] = useState<HomeProductLayout>('grid');
  const [creating, setCreating] = useState(false);
  const [headingChanges, setHeadingChanges] = useState<Record<string, string>>({});
  const [headingUploads, setHeadingUploads] = useState<Record<string, boolean>>({});
  const uploadingHeading = Object.values(headingUploads).some(Boolean);

  const applyServer = useCallback((rows: HomeSection[], copy: Record<string, string>) => {
    setSections(fromServer(rows, copy));
    setHeadingChanges({});
    setSavedPins(Object.fromEntries(rows.map((row) => [row.key, row.product_ids])));
  }, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [sectionsRes, productsRes, headingRes] = await Promise.all([fetch('/api/home-sections'), fetch('/api/products'), fetch('/api/app-content', { cache: 'no-store' })]);
      if (!sectionsRes.ok) throw new Error((await sectionsRes.json()).error ?? 'Could not load the home sections.');
      if (!headingRes.ok) throw new Error('Could not load section heading settings. Reload this page before editing.');
      const headingContent = await headingRes.json() as AppContent;
      applyServer(await sectionsRes.json(), headingContent.copy);
      if (productsRes.ok) setProducts((await productsRes.json() as Product[]).filter(product => !product.quickTabKey));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the home sections.');
    } finally {
      setLoading(false);
    }
  }, [applyServer]);

  useEffect(() => {
    Promise.resolve().then(load);
    void fetchCategories().then(setCategories, () => setCategories(null));
  }, [load]);

  const dirtyPins = useMemo(
    () => sections.filter((s) => acceptsPins(s.key) && (savedPins[s.key] ?? []).join() !== s.product_ids.join()),
    [sections, savedPins],
  );

  function patch(key: string, changes: Partial<HomeSection>) {
    const heading = supportsHeading(key) ? headingChangesForPatch(key, changes) : {};
    if (Object.keys(heading).length) setHeadingChanges(previous => ({ ...previous, ...heading }));
    setSections((prev) => prev.map((s) => (s.key === key ? { ...s, ...changes } : s)));
  }

  function move(index: number, dir: -1 | 1) {
    setSections((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function handleSave() {
    if (uploadingHeading || saving) return;
    let savingHeadings = false;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/home-sections', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sections }),
      });
      if (!res.ok) throw new Error(res.status === 401
        ? 'Your admin session expired. Sign in again in another tab, then retry Save. Your edits are still here.'
        : (await res.json()).error ?? 'Save failed.');
      for (const section of dirtyPins) {
        const pinRes = await fetch('/api/home-sections/products', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: section.key, productIds: section.product_ids }),
        });
        if (!pinRes.ok) throw new Error(`${labelFor(section)}: ${(await pinRes.json()).error ?? 'could not save the products.'}`);
      }
      savingHeadings = true;
      await saveHeadingChanges(headingChanges);
      await load();
      toast.success('Home sections and headings saved');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Save failed.';
      setError(savingHeadings ? `Layout and products saved. Heading changes are still unsaved: ${message} Retry Save; your edits are retained.` : message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreate() {
    const title = newTitle.trim();
    if (!title || creating || saving) return;
    setCreating(true);
    try {
      const res = await fetch('/api/home-sections', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, display_layout: newLayout }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? 'Could not add the section.');
      // Keep unsaved edits while appending the new section.
      const created = (body as HomeSection[]).find((row) => row.is_custom && row.title === title && !sections.some((s) => s.key === row.key));
      if (created) {
        setSections((prev) => [...prev, ...fromServer([created])]);
        setSavedPins((prev) => ({ ...prev, [created.key]: [] }));
        setOpenPicker(created.key);
      }
      setNewTitle('');
      toast.success('Section added', 'Pick products or a category, then save to show it on Home.');
    } catch (err) {
      toast.error('Could not add the section', err instanceof Error ? err.message : undefined);
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(section: HomeSection) {
    const ok = await confirmAction({
      title: `Delete “${labelFor(section)}”?`,
      message: 'The section and its picked products are removed from the Home screen.',
      confirmLabel: 'Delete', tone: 'danger',
    });
    if (!ok) return;
    const res = await fetch(`/api/home-sections?key=${encodeURIComponent(section.key)}`, { method: 'DELETE' });
    if (!res.ok) { toast.error('Could not delete the section', (await res.json()).error); return; }
    setSections((prev) => prev.filter((s) => s.key !== section.key));
    toast.success('Section deleted');
  }

  if (loading) return <p className="text-sm text-muted">Loading…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Home Sections</h1>
          <p className="page-subtitle">
            Set the order and layout of sections on the Customer Home All tab, and choose which products to feature.
          </p>
        </div>
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void handleCreate(); }}>
          <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={60}
            aria-label="New section title" placeholder="New section title" className={clsx(inputClass, 'sm:w-52')} />
          <select aria-label="New section layout" value={newLayout} className={clsx(inputClass, 'sm:w-auto')}
            onChange={(e) => { if (isHomeProductLayout(e.target.value)) setNewLayout(e.target.value); }}>
            {LAYOUT_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button type="submit" className="btn btn-secondary" disabled={!newTitle.trim() || creating || saving}>
            <Plus size={14} /> {creating ? 'Adding…' : 'Add section'}
          </button>
        </form>
      </div>

      {error && <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}

      <fieldset disabled={saving || creating} className="flex flex-col gap-3">
        {sections.map((s, i) => {
          const pinnable = acceptsPins(s.key);
          const layout = homeProductLayout(s.key, s.display_layout);
          const capacity = pinCapacity(s.key, layout);
          return (
            <div key={s.key} className={clsx('card p-5', !s.enabled && 'opacity-70')}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex flex-col">
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="icon-btn h-7 w-7"><ArrowUp size={14} /></button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === sections.length - 1} aria-label="Move down" className="icon-btn h-7 w-7"><ArrowDown size={14} /></button>
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-ink">{labelFor(s)}</p>
                      {s.is_custom && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-ink-soft">Your section</span>}
                      {pinnable && !s.source_category_id && s.product_ids.length > 0 && (
                        <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">{s.product_ids.length} picked</span>
                      )}
                    </div>
                    <p className="text-xs text-muted">{s.key}</p>
                    {s.is_custom && !s.enabled && <p className="mt-1 text-xs text-muted">Hidden from customers. Check Shown and save to publish.</p>}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {s.is_custom && (
                    <button type="button" className="btn btn-ghost" onClick={() => void handleDelete(s)}><Trash2 size={14} /> Delete</button>
                  )}
                  <label className="flex items-center gap-2 text-sm font-medium text-ink">
                    <input type="checkbox" checked={s.enabled} onChange={(e) => patch(s.key, { enabled: e.target.checked })} className="h-4 w-4 rounded border-border" />
                    {s.enabled ? 'Shown' : 'Hidden'}
                  </label>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">Title</label>
                  <input value={s.title ?? ''} onChange={(e) => patch(s.key, { title: e.target.value })}
                    maxLength={120} placeholder={s.is_custom ? 'Required' : SECTION_META[s.key]?.defaultTitle ?? 'Default heading'} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">Subtitle</label>
                  <input maxLength={300} value={s.subtitle ?? ''} onChange={(e) => patch(s.key, { subtitle: e.target.value })} placeholder="Optional sub-copy" className={inputClass} />
                </div>
                {supportsHeading(s.key) && <div className="sm:col-span-2">
                  <HomeSectionHeadingFields title={s.title || SECTION_META[s.key]?.defaultTitle || labelFor(s)} subtitle={s.subtitle}
                    imageUrl={s.heading_image_url} showSeeAll={s.heading_see_all !== false}
                    onChange={changes => patch(s.key, changes)}
                    onUploadingChange={uploading => setHeadingUploads(previous => ({ ...previous, [s.key]: uploading }))} />
                </div>}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-muted">Background color</label>
                  <div className="flex items-center gap-2">
                    <input type="color" value={s.bg_color ?? '#ffffff'} onChange={(e) => patch(s.key, { bg_color: e.target.value })} className="h-9 w-10 rounded-lg border border-border bg-card" />
                    <input value={s.bg_color ?? ''} onChange={(e) => patch(s.key, { bg_color: e.target.value })} placeholder="#RRGGBB (blank = default)" className={clsx(inputClass, 'flex-1')} />
                    {s.bg_color && <button type="button" onClick={() => patch(s.key, { bg_color: null })} className="btn btn-ghost">Clear</button>}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-muted">Show from (IST)</label>
                    <input type="datetime-local" value={s.starts_at ?? ''} onChange={(e) => patch(s.key, { starts_at: e.target.value || null })} className={inputClass} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-muted">Hide after (IST)</label>
                    <input type="datetime-local" value={s.ends_at ?? ''} onChange={(e) => patch(s.key, { ends_at: e.target.value || null })} className={inputClass} />
                  </div>
                </div>
              </div>

              {s.key === 'new-for-you' && <div className="mt-4">
                <p className="mb-3 text-sm text-muted">Recently added products appear first automatically. Choose Horizontal or Grid below. Use the arrows to change the section position, then save.</p>
              </div>}
              {supportsHomeBanner(s.key) && (
                <div className="mt-4 border-t border-border pt-4">
                  <label htmlFor={`banner-${s.key}`} className="mb-1.5 block text-xs font-medium text-muted">
                    {s.key === 'namma-brands' ? 'Header image' : 'Section banner image'}
                  </label>
                  <div className="flex flex-wrap items-start gap-3">
                    <ProductImageUpload
                      key={s.banner_image_url || defaultHomeBanner(s.key)}
                      imageUrl={s.banner_image_url || defaultHomeBanner(s.key)}
                      onChange={(url) => patch(s.key, { banner_image_url: url })}
                      bucket="appsui"
                      small
                    />
                    <div className="min-w-56 flex-1">
                      <input id={`banner-${s.key}`} value={s.banner_image_url ?? ''} maxLength={2048}
                        onChange={(e) => patch(s.key, { banner_image_url: e.target.value || null })}
                        placeholder={defaultHomeBanner(s.key) || 'https://images.gloceries.com/…'} className={inputClass} />
                      <p className="mt-1 text-xs text-muted">
                        {s.key === 'namma-brands'
                          ? 'Upload or paste an HTTPS URL. Shown full width at its own shape (the default is 3:1). Cards: Home → Namma Brands.'
                          : 'Upload a wide image or paste an HTTPS URL. A 4:1 image fits the banner.'}
                      </p>
                      {s.banner_image_url && (
                        <button type="button" className="btn btn-ghost mt-2"
                          onClick={() => patch(s.key, { banner_image_url: null })}>{defaultHomeBanner(s.key) ? 'Use default image' : 'Remove banner'}</button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {layout && (
                <label className="mt-4 block max-w-xs text-xs font-medium text-muted">
                  Card layout
                  <select className={clsx(inputClass, 'mt-1.5')} value={layout}
                    onChange={(e) => { if (isHomeProductLayout(e.target.value)) patch(s.key, { display_layout: e.target.value }); }}>
                    {LAYOUT_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
              )}

              {(pinnable || s.key === 'festival-picks') && (
                <label className="mt-3 flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={Boolean(s.use_premium_images)} onChange={(e) => patch(s.key, { use_premium_images: e.target.checked })} className="h-4 w-4 rounded border-border" />
                  Use premium photos on cards
                  <span className="text-xs text-muted">(products with a Photoroom background; others keep the standard photo)</span>
                </label>
              )}

              {pinnable && (
                <div className="mt-4 border-t border-border pt-4">
                  <label className="block max-w-sm text-xs font-medium text-muted">
                    Product source
                    <select className={clsx(inputClass, 'mt-1.5')} value={s.source_category_id ?? ''}
                      onChange={(e) => patch(s.key, { source_category_id: e.target.value || null })}>
                      <option value="">Manual product selection</option>
                      {s.source_category_id && !categories?.some((category) => category.isActive && category.id === s.source_category_id) && (
                        <option value={s.source_category_id}>{categories?.find((category) => category.id === s.source_category_id)?.name ?? 'Current category'} (unavailable)</option>
                      )}
                      <optgroup label="Catalogue categories">
                        {categories?.filter((category) => category.isActive).map((category) => (
                          <option key={category.id} value={category.id}>{category.name}</option>
                        ))}
                      </optgroup>
                    </select>
                  </label>
                  {categories === null && (
                    <button type="button" className="mt-2 text-xs text-brand" onClick={() => void fetchCategories().then(setCategories, () => toast.error('Could not load categories'))}>
                      Load catalogue categories
                    </button>
                  )}
                  {s.source_category_id ? (
                    <p className="mt-3 text-xs text-muted">
                      Shows up to {capacity} in-stock products from this category. See all opens the full category.
                    </p>
                  ) : (
                    <>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-ink">Picked products</p>
                          <p className="text-xs text-muted">
                            {s.is_custom
                              ? `Shows up to ${capacity} in-stock picks here. See all opens the full collection.`
                              : s.pinned_only
                                ? `Shows only your picks — the first ${capacity} in stock, in this order.`
                                : `Your picks fill the first of ${capacity} cards; the rest stay automatic.`}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          {!s.is_custom && (
                            <label className="flex items-center gap-2 text-sm text-ink">
                              <input type="checkbox" checked={s.pinned_only} onChange={(e) => patch(s.key, { pinned_only: e.target.checked })} className="h-4 w-4 rounded border-border" />
                              Only show my picks
                            </label>
                          )}
                          <button type="button" className="btn btn-secondary" onClick={() => setOpenPicker(openPicker === s.key ? null : s.key)}>
                            {openPicker === s.key ? 'Done' : s.product_ids.length ? 'Edit products' : 'Pick products'}
                          </button>
                        </div>
                      </div>
                      {openPicker === s.key && (
                        <div className="mt-3">
                          <ProductPinPicker productIds={s.product_ids} products={products} capacity={capacity}
                            onChange={(ids) => patch(s.key, { product_ids: ids })} />
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {sections.length === 0 && <p className="py-6 text-center text-sm text-muted">No sections found. Run migration 058.</p>}
      </fieldset>

      <div className="sticky bottom-4 flex items-center gap-3">
        <button type="button" onClick={handleSave} disabled={saving || creating || uploadingHeading} className="btn btn-primary">
          {saving ? 'Saving…' : uploadingHeading ? 'Uploading heading image…' : 'Save'}
        </button>
        {dirtyPins.length > 0 && <p className="text-xs text-muted">Unsaved product picks in {dirtyPins.map(labelFor).join(', ')}.</p>}
      </div>
    </div>
  );
}
