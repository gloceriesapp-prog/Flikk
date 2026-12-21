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
import { acceptsPins, isoToScheduleInput, pinCapacity, supportsBand } from '@/lib/homeSectionPins';
import { BAND_THEMES, BAND_THEME_NAMES } from '../../../../../../packages/home-content/bandThemes.js';
import { fetchCategories } from '@/lib/supabase/categories';
import type { Category, Product } from '@/lib/types';
import { defaultHomeBanner, supportsHomeBanner, homeProductLayout, isHomeProductLayout, type HomeProductLayout } from '../../../../../../packages/home-content/sectionLayout.js';
import { RECOMMENDED_SECTION_KEY } from '../../../../../../packages/home-content/recommendedSection.js';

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
  band?: boolean;
  band_theme?: string | null;
  text_color?: string | null;
  view_all_color?: string | null;
}

type BandTheme = keyof typeof BAND_THEMES;
const HEX = /^#[0-9a-f]{6}$/i;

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

// What a customer sees for this section right now, with the fix when it is
// not showing. Mirrors the app: a section with nothing to list is skipped.
type SectionStatus = { label: string; tone: 'live' | 'off' | 'warn'; hint?: string };
// inStock: ids of products customers can buy now (undefined while loading).
function sectionStatus(s: HomeSection, inStock?: Set<string>, now = Date.now()): SectionStatus {
  if (!s.enabled) return { label: 'Hidden', tone: 'off', hint: 'Switched off. Turn on “Show on Home” and save.' };
  if (s.starts_at && Date.parse(s.starts_at) > now) return { label: 'Scheduled', tone: 'off', hint: `Starts ${s.starts_at.replace('T', ' ')} IST.` };
  if (s.ends_at && Date.parse(s.ends_at) <= now) return { label: 'Ended', tone: 'off', hint: 'Its “Hide after” time has passed.' };
  if ((s.is_custom || s.pinned_only) && !s.source_category_id && s.product_ids.length === 0)
    return { label: 'Not showing', tone: 'warn', hint: 'No products yet. Open it, pick products or choose a category, then save.' };
  if ((s.is_custom || s.pinned_only) && !s.source_category_id && inStock && !s.product_ids.some((id) => inStock.has(id)))
    return { label: 'Not showing', tone: 'warn', hint: 'Every picked product is out of stock. Pick in-stock products or choose a category.' };
  return { label: 'Live', tone: 'live' };
}
const STATUS_CLASS: Record<SectionStatus['tone'], string> = {
  live: 'bg-emerald-50 text-emerald-700',
  off: 'bg-slate-100 text-slate-600',
  warn: 'bg-amber-50 text-amber-800',
};

function StepTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">{children}</h3>;
}

export default function HomeSectionsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<HomeSection[]>([]);
  const [savedPins, setSavedPins] = useState<Record<string, string[]>>({});
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [openPicker, setOpenPicker] = useState<string | null>(null);
  // One section editor open at a time keeps the long list scannable.
  const [expanded, setExpanded] = useState<string | null>(null);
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

  const inStock = useMemo(() => products.length
    ? new Set(products.filter((product) => product.stockStatus !== 'out_of_stock' && (product.approvalStatus ?? 'approved') === 'approved').map((product) => product.id))
    : undefined, [products]);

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
      if (next[index].key === RECOMMENDED_SECTION_KEY || next[target].key === RECOMMENDED_SECTION_KEY) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function handleSave() {
    // An empty list here means the load failed or has not finished; saving it
    // would try to replace the whole Home layout.
    if (uploadingHeading || saving || loading || sections.length === 0) return;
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
      const empty = sections.filter((section) => sectionStatus(section, inStock).tone === 'warn');
      if (empty.length) toast.error('Saved, but not showing yet', `${empty.map(labelFor).join(', ')}: pick products or choose a category.`);
      else toast.success('Home sections and headings saved');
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
        setExpanded(created.key);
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
            Everything on the customer Home “All” tab, top to bottom. Tap a section to edit it; use the arrows to reorder. Changes go live when you press Save.
          </p>
          {sections.length > 0 && (() => {
            const statuses = sections.map((section) => sectionStatus(section, inStock));
            const count = (tone: SectionStatus['tone']) => statuses.filter((status) => status.tone === tone).length;
            return <p className="mt-2 flex flex-wrap gap-2 text-xs">
              <span className={clsx('rounded-full px-2.5 py-1 font-medium', STATUS_CLASS.live)}>{count('live')} live</span>
              <span className={clsx('rounded-full px-2.5 py-1 font-medium', STATUS_CLASS.off)}>{count('off')} hidden or scheduled</span>
              {count('warn') > 0 && <span className={clsx('rounded-full px-2.5 py-1 font-medium', STATUS_CLASS.warn)}>{count('warn')} need products</span>}
            </p>;
          })()}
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
          const recommended = s.key === RECOMMENDED_SECTION_KEY;
          const pinnable = acceptsPins(s.key);
          const layout = homeProductLayout(s.key, s.display_layout);
          const capacity = pinCapacity(s.key, layout);
          const open = expanded === s.key;
          const status = sectionStatus(s, inStock);
          return (
            <div key={s.key} className={clsx('card p-4', open && 'ring-2 ring-blue-500/30')}>
              <div className="flex items-center gap-3">
                <div className="flex flex-col">
                  <button type="button" onClick={() => move(i, -1)} disabled={recommended || i === 0 || sections[i - 1]?.key === RECOMMENDED_SECTION_KEY} aria-label="Move up" className="icon-btn h-7 w-7"><ArrowUp size={14} /></button>
                  <button type="button" onClick={() => move(i, 1)} disabled={recommended || i === sections.length - 1} aria-label="Move down" className="icon-btn h-7 w-7"><ArrowDown size={14} /></button>
                </div>
                <span className="w-6 shrink-0 text-center text-xs font-semibold text-muted">{i + 1}</span>
                <button type="button" onClick={() => setExpanded(open ? null : s.key)} aria-expanded={open}
                  className="min-w-0 flex-1 text-left">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className={clsx('text-sm font-semibold text-ink', !s.enabled && 'text-muted')}>{s.is_custom ? labelFor(s) : s.title || labelFor(s)}</span>
                    <span className={clsx('rounded-full px-2 py-0.5 text-[11px] font-semibold', STATUS_CLASS[status.tone])}>{status.label}</span>
                    {s.is_custom && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-medium text-ink-soft">{recommended ? 'Above category cards' : 'Your section'}</span>}
                    {s.band && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-700">Band{s.band_theme ? ` · ${BAND_THEME_NAMES[s.band_theme as BandTheme] ?? s.band_theme}` : ''}</span>}
                    {pinnable && (s.source_category_id
                      ? <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">From a category</span>
                      : s.product_ids.length > 0 && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">{s.product_ids.length} picked</span>)}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {status.hint ?? (s.is_custom ? 'Your product section' : SECTION_META[s.key]?.label ?? s.key)}
                  </span>
                </button>
                <label className="flex shrink-0 items-center gap-2 text-sm font-medium text-ink">
                  <input type="checkbox" checked={s.enabled} onChange={(e) => patch(s.key, { enabled: e.target.checked })} className="h-4 w-4 rounded border-border" />
                  Show on Home
                </label>
                <button type="button" className="btn btn-ghost shrink-0" onClick={() => setExpanded(open ? null : s.key)}>{open ? 'Close' : 'Edit'}</button>
              </div>

              {open && <div className="mt-4 border-t border-border pt-4">
              {s.is_custom && !recommended && <div className="mb-4 flex justify-end">
                <button type="button" className="btn btn-ghost text-danger" onClick={() => void handleDelete(s)}><Trash2 size={14} /> Delete section</button>
              </div>}
              <StepTitle>Heading and colours</StepTitle>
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
                {supportsBand(s.key) && <div className="space-y-3 rounded-xl bg-slate-50 p-3 sm:col-span-2">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input type="checkbox" checked={Boolean(s.band)} onChange={(e) => patch(s.key, { band: e.target.checked })} className="h-4 w-4 rounded border-border" />
                    Show as a designed band
                  </label>
                  {s.band && <>
                    <p className="text-xs text-muted">Same look as the Grocery and Fresh bands: a colour block with your heading, a header image on the right, and separate white product cards. Pick a theme, or “Custom” to use the Background color above.</p>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-muted">Header image (right side of the band)</label>
                      <div className="flex flex-wrap items-start gap-3">
                        <ProductImageUpload key={s.banner_image_url || 'none'} imageUrl={s.banner_image_url || ''} bucket="appsui" small
                          onChange={(url) => patch(s.key, { banner_image_url: url })} />
                        <div className="min-w-56 flex-1">
                          <input value={s.banner_image_url ?? ''} maxLength={2048} placeholder="https://images.gloceries.com/…"
                            onChange={(e) => patch(s.key, { banner_image_url: e.target.value || null })} className={inputClass} />
                          <p className="mt-1 text-xs text-muted">Transparent PNG or WebP works best, about 390×118. Leave empty for a text-only band.</p>
                          {s.banner_image_url && <button type="button" className="btn btn-ghost mt-2" onClick={() => patch(s.key, { banner_image_url: null })}>Remove image</button>}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                      <button type="button" aria-pressed={!s.band_theme} onClick={() => patch(s.key, { band_theme: null })}
                        style={{ backgroundColor: s.bg_color && HEX.test(s.bg_color) ? s.bg_color : '#FBE0C2', color: s.text_color && HEX.test(s.text_color) ? s.text_color : '#7A2E10' }}
                        className="rounded-xl border-2 border-transparent p-2 text-xs font-semibold aria-pressed:border-blue-500">Custom</button>
                      {(Object.keys(BAND_THEMES) as BandTheme[]).map(key => <button key={key} type="button" aria-pressed={s.band_theme === key}
                        onClick={() => patch(s.key, { band_theme: key })}
                        style={{ background: `linear-gradient(${BAND_THEMES[key].top}, ${BAND_THEMES[key].bottom})`, color: BAND_THEMES[key].title }}
                        className="rounded-xl border-2 border-transparent p-2 text-xs font-semibold aria-pressed:border-blue-500">{BAND_THEME_NAMES[key]}</button>)}
                    </div>
                    {!s.band_theme && <div>
                      <label className="mb-1.5 block text-xs font-medium text-muted">Heading text colour</label>
                      <div className="flex items-center gap-2">
                        <input type="color" value={s.text_color && HEX.test(s.text_color) ? s.text_color : '#7a2e10'} onChange={(e) => patch(s.key, { text_color: e.target.value.toUpperCase() })} className="h-9 w-10 rounded-lg border border-border bg-card" />
                        <input value={s.text_color ?? ''} maxLength={7} onChange={(e) => patch(s.key, { text_color: e.target.value })} placeholder="#7A2E10" className={clsx(inputClass, 'flex-1')} />
                      </div>
                    </div>}
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-muted">View All button colour (white if empty)</label>
                      <div className="flex items-center gap-2">
                        <input type="color" value={s.view_all_color && HEX.test(s.view_all_color) ? s.view_all_color : '#ffffff'} onChange={(e) => patch(s.key, { view_all_color: e.target.value.toUpperCase() })} className="h-9 w-10 rounded-lg border border-border bg-card" />
                        <input value={s.view_all_color ?? ''} maxLength={7} onChange={(e) => patch(s.key, { view_all_color: e.target.value || null })} placeholder="#FFFFFF" className={clsx(inputClass, 'flex-1')} />
                        {s.view_all_color && <button type="button" className="btn btn-ghost" onClick={() => patch(s.key, { view_all_color: null })}>Reset</button>}
                      </div>
                    </div>
                  </>}
                </div>}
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
              {supportsHomeBanner(s.key) && !s.band && (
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

              {(layout || pinnable) && <div className="mt-5 border-t border-border pt-4"><StepTitle>Cards</StepTitle></div>}
              {layout && (
                <label className="block max-w-xs text-xs font-medium text-muted">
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
                <div className="mt-5 border-t border-border pt-4">
                  <StepTitle>Products</StepTitle>
                  {recommended && <p className="mb-3 text-sm text-muted">Choose products below and save. This section appears above the category cards and stays hidden until a selected product is available for the customer’s location.</p>}
                  {!recommended && <label className="block max-w-sm text-xs font-medium text-muted">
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
                  </label>}
                  {!recommended && categories === null && (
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
              </div>}
            </div>
          );
        })}
        {sections.length === 0 && (loading
          ? <p className="py-6 text-center text-sm text-muted">Loading sections…</p>
          : error
            ? <div className="flex flex-col items-center gap-3 py-6"><p className="text-center text-sm text-muted">The sections could not be loaded, so nothing can be saved yet.</p>
                <button type="button" className="btn btn-secondary" onClick={() => { setLoading(true); void load(); }}>Retry</button></div>
            : <p className="py-6 text-center text-sm text-muted">No sections yet.</p>)}
      </fieldset>

      <div className="sticky bottom-4 flex items-center gap-3">
        <button type="button" onClick={handleSave} disabled={saving || creating || uploadingHeading || loading || sections.length === 0} className="btn btn-primary">
          {saving ? 'Saving…' : uploadingHeading ? 'Uploading heading image…' : 'Save'}
        </button>
        {dirtyPins.length > 0 && <p className="text-xs text-muted">Unsaved product picks in {dirtyPins.map(labelFor).join(', ')}.</p>}
      </div>
    </div>
  );
}
