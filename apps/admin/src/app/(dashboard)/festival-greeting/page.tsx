'use client';

// Festival Greeting — the singleton greeting banner (title + tagline +
// up to 3 category chips) and the customer Home festival tab (on/off, tab
// title, colours, artwork; migration 112). The tab is off until switched on
// here; its shelves are the Festival Section's products, or keyword-matched
// nearby stock when that section has none. Same load()/save() fetch shape
// as festival-section/page.tsx.

import { useCallback, useEffect, useRef, useState } from 'react';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { CHRISTMAS_PRESET } from '@/features/festival/christmasPreset';
import { FestivalPreview } from '@/features/festival/FestivalPreview';
import { toast } from '@/components/ui/Toast';

interface GreetingCategory {
  id: string;
  title: string;
}

interface FestivalGreeting {
  id: string;
  is_active: boolean;
  title: string | null;
  tagline: string | null;
  categories: GreetingCategory[] | null;
  tab_enabled: boolean;
  tab_title: string;
  tab_background_color: string;
  tab_header_color: string;
  tab_header_image_url: string | null;
  tab_banner_image_url: string | null;
}

const inputClass = 'w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10';
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export default function FestivalGreetingPage() {
  const initialized = useRef(false);
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const [presetApplied, setPresetApplied] = useState(false);
  const [layoutEnabled, setLayoutEnabled] = useState<boolean | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [tagline, setTagline] = useState('');
  const [isActive, setIsActive] = useState(false);
  const [categories, setCategories] = useState<GreetingCategory[]>([]);
  const [tabEnabled, setTabEnabled] = useState(false);
  const [tabTitle, setTabTitle] = useState('Navratri');
  const [tabBackgroundColor, setTabBackgroundColor] = useState('#FFF1D6');
  const [tabHeaderColor, setTabHeaderColor] = useState('#F6C667');
  const [tabHeaderImageUrl, setTabHeaderImageUrl] = useState('');
  const [tabBannerImageUrl, setTabBannerImageUrl] = useState('');

  const applyChristmas = useCallback((previousTitle?: string) => {
    if (previousTitle?.trim().toLowerCase() !== 'christmas') { setTabHeaderImageUrl(''); setTabBannerImageUrl(''); }
    setTabTitle(CHRISTMAS_PRESET.tab_title); setTabEnabled(true); setIsActive(true);
    setTitle(CHRISTMAS_PRESET.title); setTagline(CHRISTMAS_PRESET.tagline);
    setTabBackgroundColor(CHRISTMAS_PRESET.tab_background_color); setTabHeaderColor(CHRISTMAS_PRESET.tab_header_color);
    setCategories(CHRISTMAS_PRESET.categories); setPresetApplied(true);
  }, []);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [res, layoutResponse] = await Promise.all([fetch('/api/festival-greeting'), fetch('/api/home-content/festivals')]);
      if (layoutResponse.ok) { const layout = await layoutResponse.json(); setLayoutEnabled(layout.content?.enabled === true); }
      if (!res.ok) throw new Error('Could not load the festival settings. Retry before saving.');
      const data: FestivalGreeting | null = await res.json();
      setTitle(data?.title ?? '');
      setTagline(data?.tagline ?? '');
      setIsActive(data?.is_active ?? false);
      setCategories(Array.isArray(data?.categories) ? data!.categories! : []);
      setTabEnabled(data?.tab_enabled ?? false);
      setTabTitle(data?.tab_title ?? 'Navratri');
      setTabBackgroundColor(data?.tab_background_color ?? '#FFF1D6');
      setTabHeaderColor(data?.tab_header_color ?? '#F6C667');
      setTabHeaderImageUrl(data?.tab_header_image_url ?? '');
      setTabBannerImageUrl(data?.tab_banner_image_url ?? '');
      if (!initialized.current && new URLSearchParams(window.location.search).get('preset') === 'christmas') applyChristmas(data?.tab_title);
      initialized.current = true; setLoaded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the festival greeting.');
    } finally {
      setLoading(false);
    }
  }, [applyChristmas]);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  function updateCategoryTitle(id: string, value: string) {
    setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, title: value } : c)));
  }

  async function handleSave() {
    if (!loaded || Object.values(uploading).some(Boolean)) return;
    if (!tabTitle.trim()) {
      setError('Give the festival tab a title.');
      return;
    }
    if (!HEX_COLOR.test(tabHeaderColor) || !HEX_COLOR.test(tabBackgroundColor)) {
      setError('Enter a six-digit hex colour for the header and background, such as #F6C667.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/festival-greeting', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title, tagline, is_active: isActive, categories,
          tab_enabled: tabEnabled,
          tab_title: tabTitle.trim(),
          tab_background_color: tabBackgroundColor,
          tab_header_color: tabHeaderColor,
          tab_header_image_url: tabHeaderImageUrl,
          tab_banner_image_url: tabBannerImageUrl,
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error ?? 'Save failed.');
      await load();
      setPresetApplied(false);
      toast.success('Saved. Customers see it within a few seconds.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-muted">Loading…</p>;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="page-title">Festival Greeting</h1>
        <p className="text-sm text-muted">The festival tab on the customer Home screen, with its greeting banner and category chips.</p>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div><h2 className="text-sm font-semibold text-ink">Festival Quick category</h2><p className="mt-1 text-xs text-muted">Christmas appears immediately after All and opens your existing festival page.</p></div>
        <button type="button" onClick={() => applyChristmas(tabTitle)} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white">Use Christmas</button>
        {presetApplied && <p role="status" className="w-full text-xs text-muted">Christmas draft prepared. Upload your Christmas logo and banner, then Save. Seasonal artwork is cleared when switching from a different festival.</p>}
      </div>
      <a href="/festival-layout" className="rounded-2xl border border-border bg-card p-4 text-sm font-medium text-ink">
        Manage festival sections, products, ordering and visibility →
      </a>
      {layoutEnabled === false && <p role="status" className="rounded-2xl border border-border bg-card p-4 text-sm text-ink">The festival destination is hidden. Open <a href="/festival-layout" className="font-semibold text-brand underline">Festival sections &amp; layout</a>, enable Show this tab, and Publish to make the Christmas shortcut visible. Your sections and products are kept.</p>}
      {error && <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}

      <div className="card p-5">
        <h2 className="mb-1 text-sm font-semibold text-ink">Festival tab</h2>
        <p className="mb-4 text-xs text-muted">
          When on, a tab with this title appears first after All. Its shelves are published from Festival sections & layout; the Festival products page supplies the shared
          curated rail. Disable the whole destination using Show this tab in Festival sections & layout.
          This switch controls the seasonal tab title, greeting and artwork.
        </p>
        <div className="flex flex-col gap-4">
          <label className="flex items-center gap-2 text-sm font-medium text-ink">
            <input type="checkbox" checked={tabEnabled} onChange={(e) => setTabEnabled(e.target.checked)} className="h-4 w-4 rounded border-border" />
            Show the festival tab
          </label>
          <div>
            <label htmlFor="tab-title" className="mb-1.5 block text-xs font-medium text-muted">Tab title</label>
            <input id="tab-title" value={tabTitle} maxLength={30} onChange={(e) => setTabTitle(e.target.value)} placeholder="e.g. Diwali" className={inputClass} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {([
              ['tab-bg', 'Welcome banner & festival background', tabBackgroundColor, setTabBackgroundColor],
              ['tab-header', 'Header colour', tabHeaderColor, setTabHeaderColor],
            ] as const).map(([id, label, value, setValue]) => (
              <div key={id}>
                <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-muted">{label}</label>
                <div className="flex items-center gap-2">
                  <input id={id} type="color" value={HEX_COLOR.test(value) ? value : '#FFFFFF'} onChange={(e) => setValue(e.target.value.toUpperCase())} className="h-10 w-12 shrink-0 rounded-lg border border-border bg-canvas" />
                  <input
                    type="text"
                    aria-label={`${label} hex code`}
                    aria-describedby={`${id}-hint`}
                    aria-invalid={!HEX_COLOR.test(value)}
                    value={value}
                    onChange={(e) => setValue(e.target.value.trim().toUpperCase())}
                    maxLength={7}
                    spellCheck={false}
                    placeholder="#F6C667"
                    className={`min-w-0 ${inputClass}`}
                  />
                </div>
                <p id={`${id}-hint`} className={`mt-1 text-xs ${HEX_COLOR.test(value) ? 'text-muted' : 'text-danger'}`}>
                  Enter a CSS hex colour, such as #F6C667.
                </p>
              </div>
            ))}
          </div>
          <div>
            <label htmlFor="tab-header-image" className="mb-1.5 block text-xs font-medium text-muted">Quick category logo (also used as festival header artwork)</label>
            <div className="mb-3"><ProductImageUpload imageUrl={tabHeaderImageUrl || undefined} bucket="festivals" small onUploadingChange={active => setUploading(previous => ({ ...previous, logo: active }))} onChange={url => setTabHeaderImageUrl(url)} /></div>
            <input id="tab-header-image" value={tabHeaderImageUrl} onChange={(e) => setTabHeaderImageUrl(e.target.value)} placeholder="Upload a logo or paste its https URL" className={inputClass} />
          </div>
          <div>
            <label htmlFor="tab-banner-image" className="mb-1.5 block text-xs font-medium text-muted">Full-width welcome banner (below the header; blank hides it)</label>
            <div className="mb-3"><ProductImageUpload imageUrl={tabBannerImageUrl || undefined} bucket="festivals" small onUploadingChange={active => setUploading(previous => ({ ...previous, banner: active }))} onChange={url => setTabBannerImageUrl(url)} /></div>
            <p className="mb-2 text-xs text-muted">Uses the full device width with no side padding or rounded corners. The artwork keeps its proportions, like Home’s welcome banner. Set its background using the colour field above.</p>
            <input id="tab-banner-image" value={tabBannerImageUrl} onChange={(e) => setTabBannerImageUrl(e.target.value)} placeholder="Upload your festival welcome image or paste its https URL" className={inputClass} />
          </div>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-3 text-sm font-semibold text-ink">Greeting</h2>
        <div className="flex flex-col gap-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Happy Ganesh Chaturthi" className={inputClass} />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">Tagline</label>
            <input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Everything you need for the celebration" className={inputClass} />
          </div>

          <label className="flex items-center gap-2 text-sm font-medium text-ink">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded border-border" />
            Show the greeting panel in the festival tab
          </label>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="mb-3 text-sm font-semibold text-ink">Categories</h2>
        <div className="flex flex-col gap-2">
          {categories.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-2xl bg-[#F9FAFB] px-3.5 py-3">
              <input value={c.title} onChange={(e) => updateCategoryTitle(c.id, e.target.value)} placeholder="Category title" className={`flex-1 ${inputClass}`} />
            </div>
          ))}
          {categories.length === 0 && <p className="py-6 text-center text-sm text-muted">No categories set yet.</p>}
        </div>
      </div>

      <FestivalPreview title={tabTitle} logo={tabHeaderImageUrl} banner={tabBannerImageUrl} background={tabBackgroundColor} header={tabHeaderColor} categories={categories} enabled={tabEnabled && layoutEnabled !== false} />

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !loaded || Object.values(uploading).some(Boolean)}
          className="rounded-[10px] bg-brand px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40 hover:bg-brand-strong"
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </div>
  );
}
