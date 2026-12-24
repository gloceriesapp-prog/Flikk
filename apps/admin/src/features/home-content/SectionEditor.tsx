'use client';

import { nonVegBandArtwork } from '../../../../../packages/home-content/nonVegBandArtwork.js';
import { freshSectionBand } from '../../../../../packages/home-content/freshCatalogueBands.js';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { BAND_THEMES, BAND_THEME_NAMES, type BandTheme, CHRISTMAS_CARDS_ID, freshSectionPlacement, freshTabTitle, categoryCardStyle, createItem, type CategoryCardStyle, type HomeContentKey, type HomeContentSection, type HomeContentItem, type FreshTabs } from '@/lib/homeContent';
import { Field, inputClass, Toggle } from './Fields';
import { PopularBrandPicker } from './PopularBrandPicker';
import { SelectionEditor } from './SelectionEditor';
import { SECTION_KIND_LABELS } from './sectionInsertion';

export function SectionEditor({
  value: section,
  tabKey,
  tabTitle,
  sections,
  freshTabs,
  onChange,
}: {
  value: HomeContentSection;
  tabKey: HomeContentKey;
  tabTitle: string;
  sections: HomeContentSection[];
  freshTabs?: FreshTabs;
  onChange: (value: HomeContentSection) => void;
}) {
  const update = (patch: Partial<HomeContentSection>) => onChange({ ...section, ...patch });
  const updateItem = (index: number, patch: Partial<HomeContentItem>) =>
    update({ items: section.items.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  function moveItem(index: number, delta: number) {
    const items = [...section.items];
    [items[index], items[index + delta]] = [items[index + delta], items[index]];
    update({ items });
  }
  const defaultBandArtwork = nonVegBandArtwork(section.id);
  const premiumPalette = section.style === 'band' && section.bandTheme ? BAND_THEMES[section.bandTheme] : undefined;
  const bandImage = section.imageUrl || (defaultBandArtwork ? `/section-artwork/${defaultBandArtwork}.svg` : '');
  const band = tabKey === 'fresh' ? freshSectionBand(section.id) : undefined;
  const hasProducts = ['products', 'hero', 'stores', 'banner'].includes(section.kind);
  const cardStyle = categoryCardStyle(section, tabKey);
  const photoCards = section.kind === 'categories' && cardStyle === 'photo';
  return (
    <div className="space-y-6">
      {band && section.style === undefined && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Section design: {band === 'green' ? 'Fresh green band' : band === 'aqua' ? 'Cooling aqua band' : 'Mangalore-tile village house band'}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            {section.title || 'Untitled section'}
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            {SECTION_KIND_LABELS[section.kind]} · {section.id}
          </p>
        </div>
        <Toggle
          label="Visible in app"
          checked={section.enabled}
          onChange={(enabled) => update({ enabled })}
        />
      </div>
      {tabKey === 'fresh' && section.kind !== 'footer' && (
        <div className="space-y-3 rounded-xl bg-slate-50 p-4">
          <Field label="Show this section in" hint="Choose the destination, then edit its title and product selection below. Village origin must be verified by you.">
            <select className={inputClass} value={freshSectionPlacement(section, sections)}
              onChange={event => update({ freshPlacement: event.target.value as HomeContentSection['freshPlacement'] })}>
              <option value="intro">Above the choices</option>
              <option value="everyday">{freshTabTitle(freshTabs, 'everyday')}</option>
              <option value="fruits">{freshTabTitle(freshTabs, 'fruits')}</option>
              <option value="village">{freshTabTitle(freshTabs, 'village')}</option>
              <option value="both">All three choices</option>
            </select>
          </Field>
          {['products', 'hero'].includes(section.kind) && <button type="button" className="text-sm font-semibold text-blue-600"
            onClick={() => update({ selection: { mode: 'manual', productIds: section.selection.productIds, categoryIds: [], storeIds: [], includeTerms: [], excludeTerms: [], discountedOnly: false } })}>Choose exact products for this section</button>}
        </div>
      )}
      {section.kind === 'products' && <div className="space-y-4 rounded-2xl bg-slate-50 p-4">
        <Field label="Section design">
          <select className={inputClass} value={section.style ?? ''} onChange={event => update({ style: event.target.value as 'plain' | 'band' })}>
            <option value="" disabled>Current design</option>
            <option value="plain">Plain section</option>
            <option value="band">Designed band</option>
          </select>
        </Field>
        {section.style === 'band' && <>
          <p className="text-sm text-slate-600">Full-width colour, artwork on the right and white product cards. Transparent PNG or WebP artwork works best.</p>
          <Field label="Premium band theme" hint="Design for a dark background. Custom colours remain available when no theme is chosen.">
            <select className={inputClass} value={section.bandTheme ?? ''} onChange={event => update({ bandTheme: event.target.value ? event.target.value as BandTheme : undefined, ...(!section.imageUrl ? { imageAspectRatio: 390 / 118 } : {}) })}>
              <option value="">Custom colour (existing design)</option>
              {(Object.keys(BAND_THEMES) as BandTheme[]).map(key => <option key={key} value={key}>{BAND_THEME_NAMES[key]}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-3 gap-2">{(Object.keys(BAND_THEMES) as BandTheme[]).map(key => <button key={key} type="button" aria-pressed={section.bandTheme === key}
            onClick={() => update({ bandTheme: key, ...(!section.imageUrl ? { imageAspectRatio: 390 / 118 } : {}) })}
            style={{ background: `linear-gradient(${BAND_THEMES[key].top}, ${BAND_THEMES[key].bottom})`, color: BAND_THEMES[key].title }} className="rounded-xl border-2 border-transparent p-3 text-xs font-semibold aria-pressed:border-blue-500">{BAND_THEME_NAMES[key]}</button>)}</div>

          <div className="flex flex-wrap gap-2">{[
            { name: 'Nati peach', backgroundColor: '#FBE0C2', textColor: '#7A2E10' },
            { name: 'Coastal blue', backgroundColor: '#CBE6F2', textColor: '#0B3D5C' },
            { name: 'Eggshell yellow', backgroundColor: '#FFF0C8', textColor: '#6B3D00' },
          ].map(preset => <button key={preset.name} type="button" className="rounded-xl border px-3 py-2 text-sm font-semibold"
            style={{ backgroundColor: preset.backgroundColor, color: preset.textColor }}
            onClick={() => update({ bandTheme: undefined, backgroundColor: preset.backgroundColor, textColor: preset.textColor })}>{preset.name}</button>)}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Band background colour" hint="Six-digit hex. Setting it switches off the theme above.">
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Pick band background colour" className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-200"
                  value={/^#[0-9a-f]{6}$/i.test(section.backgroundColor) ? section.backgroundColor : '#FBE0C2'}
                  onChange={event => update({ bandTheme: undefined, backgroundColor: event.target.value.toUpperCase() })} />
                <input className={inputClass} value={section.backgroundColor} placeholder="#FBE0C2" maxLength={7}
                  onChange={event => update({ bandTheme: undefined, backgroundColor: event.target.value })} />
              </div>
            </Field>
            <Field label="Heading and supporting text colour" hint="Six-digit hex. The product text and cart buttons keep their app colours.">
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Pick heading text colour" className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-200"
                  value={/^#[0-9a-f]{6}$/i.test(section.textColor ?? '') ? section.textColor : '#7A2E10'}
                  onChange={event => update({ textColor: event.target.value.toUpperCase() })} />
                <input className={inputClass} value={section.textColor ?? ''} placeholder="#7A2E10" maxLength={7} onChange={event => update({ textColor: event.target.value })} />
              </div>
            </Field>
            <Field label="View All button colour" hint="Six-digit hex. Leave empty for white; the label turns white on dark colours.">
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Pick View All button colour" className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-200"
                  value={/^#[0-9a-f]{6}$/i.test(section.viewAllColor ?? '') ? section.viewAllColor : '#FFFFFF'}
                  onChange={event => update({ viewAllColor: event.target.value.toUpperCase() })} />
                <input className={inputClass} value={section.viewAllColor ?? ''} placeholder="#FFFFFF" maxLength={7} onChange={event => update({ viewAllColor: event.target.value || undefined })} />
              </div>
            </Field>
          </div>
          <div className="relative overflow-hidden rounded-xl p-5" style={{ background: premiumPalette ? `linear-gradient(${premiumPalette.top}, ${premiumPalette.bottom})` : /^#[0-9a-f]{6}$/i.test(section.backgroundColor) ? section.backgroundColor : '#FBE0C2', color: premiumPalette?.title || (/^#[0-9a-f]{6}$/i.test(section.textColor ?? '') ? section.textColor : '#7A2E10') }}>
            <div className="flex min-h-24 items-center gap-3">
              <div className="min-w-0 flex-1"><p className="break-words text-xl font-bold">{section.title || 'Section title'}</p><p className="break-words text-sm">{section.subtitle}</p></div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {(section.bandTheme ? section.imageUrl : bandImage) && <img src={section.bandTheme ? section.imageUrl : bandImage} alt="" className="max-h-28 w-1/3 object-contain" />}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3" aria-hidden="true">{[1, 2, 3].map(id => <div key={id} className="h-24 rounded-2xl bg-white" />)}</div>
            <p className="mt-2 text-xs">Layout preview · product cards use your selected items</p>
          </div>
        </>}
      </div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={section.kind === 'footer' ? 'Brand name' : 'Title'}>
          <textarea
            value={section.title}
            maxLength={120}
            onChange={(event) => update({ title: event.target.value })}
            rows={2}
            className={inputClass}
          />
        </Field>
        <Field label={section.kind === 'footer' ? 'Brand message' : 'Supporting text (optional)'}>
          <textarea
            value={section.subtitle}
            maxLength={300}
            onChange={(event) => update({ subtitle: event.target.value })}
            rows={2}
            className={inputClass}
          />
        </Field>
        <Field label="Background color" hint="Six-digit hex. Leave blank for the page background.">
          <input
            value={section.backgroundColor}
            placeholder="#FFFFFF"
            maxLength={7}
            onChange={(event) => update({ backgroundColor: event.target.value })}
            className={inputClass}
          />
        </Field>
        {section.kind !== 'footer' && section.kind !== 'festival' && section.kind !== 'brands' && (
          <Field label="Visible items" hint="Maximum 24 products, shops or tiles per section.">
            <input
              type="number"
              min={1}
              max={24}
              value={section.limit}
              onChange={(event) => update({ limit: Number(event.target.value) })}
              className={inputClass}
            />
          </Field>
        )}
        {section.kind === 'categories' && (
          <Field label="Category card style">
            <select value={cardStyle} className={inputClass}
              onChange={(event) => update({ categoryCardStyle: event.target.value as CategoryCardStyle })}>
              <option value="standard">Standard tiles</option>
              <option value="photo">Photo cards · horizontal scroll</option>
            </select>
          </Field>
        )}
        {!photoCards && ['products', 'hero', 'categories'].includes(section.kind) && (
          <>
            <Field label="Layout">
              <select
                value={section.layout}
                onChange={(event) =>
                  update({ layout: event.target.value as HomeContentSection['layout'] })
                }
                className={inputClass}
              >
                <option value="horizontal">Horizontal scroll</option>
                <option value="grid">Grid</option>
              </select>
            </Field>
            {section.layout === 'grid' && (
              <Field label="Columns">
                <select
                  value={section.columns}
                  onChange={(event) =>
                    update({ columns: Number(event.target.value) as HomeContentSection['columns'] })
                  }
                  className={inputClass}
                >
                  {[2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} per row
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </>
        )}
      </div>
      {section.kind === 'festival' && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Products come from the Festival products page.</p>
          <p className="mt-1 text-amber-800">
            This section shows the one shared festival product shelf — edit its products and
            activate it under <span className="font-medium">Festival products</span> in the sidebar.
            Here you set the optional <span className="font-medium">title</span> and{' '}
            <span className="font-medium">background image</span> shown above that shelf, and the{' '}
            <span className="font-medium">Visible in app</span> toggle. The whole block hides
            automatically in the app when no festival is active.
          </p>
        </div>
      )}
      {(['banner', 'hero', 'festival'].includes(section.kind) || section.style === 'band') && (
        <div className="space-y-4 rounded-2xl bg-slate-50 p-4">
          {section.kind === 'banner' ? <p className="text-sm leading-6 text-slate-600">This image appears at this section’s position in the tab. Add more image ads with Add content, and use Up / Down to choose where each appears. Visible in app controls this ad independently.</p> : null}
          {section.style === 'band' && <p className="text-sm text-slate-600">Header artwork (optional). Design for a dark background when using a premium theme. Upload an image to replace the illustration. Nati Kori, the fish catch and Egg Basket use their built-in artwork when the URL is blank.</p>}
          <ProductImageUpload imageUrl={section.style === 'band' ? bandImage : section.imageUrl} bucket="banners" onChange={(url) => update({ imageUrl: url })} />
          {section.style === 'band' && defaultBandArtwork && section.imageUrl && <button type="button" className="text-sm font-semibold text-blue-600" onClick={() => update({ imageUrl: '' })}>Use default header illustration</button>}
          <Field
            label={section.style === 'band' ? 'Right-side header image URL' : 'Image URL'}
            hint="Public HTTPS image. Change the URL when replacing an image to refresh customer caches."
          >
            <input
              type="url"
              value={section.imageUrl}
              onChange={(event) => update({ imageUrl: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Image aspect ratio" hint={(section.kind === 'hero' || section.style === 'band')
            ? 'Width divided by height. Use 1 for a square image.'
            : 'Width divided by height; 2 gives a 2:1 banner.'}>
            <input
              type="number"
              min={0.3}
              max={5}
              step={0.1}
              value={section.imageAspectRatio}
              onChange={(event) => update({ imageAspectRatio: Number(event.target.value) })}
              className={inputClass}
            />
          </Field>
          {section.style !== 'band' && <Toggle
            label="Fade the left and bottom edges into the background"
            checked={section.imageFade}
            onChange={(imageFade) => update({ imageFade })}
          />}
        </div>
      )}
      {section.kind !== 'footer' && section.kind !== 'brands' && (
        <div className="flex flex-wrap gap-4">
          {section.kind === 'hero' && (
            <Toggle
              label="Show product images"
              checked={section.showProductImages !== false}
              onChange={(showProductImages) => update({ showProductImages: showProductImages ? undefined : false })}
            />
          )}
          <Toggle
            label="Hide when there are no available items"
            checked={section.hideWhenEmpty}
            onChange={(hideWhenEmpty) => update({ hideWhenEmpty })}
          />
          <Toggle
            label={section.kind === 'stores' ? 'Show store button' : 'Show explore button'}
            checked={section.buttonEnabled}
            onChange={(buttonEnabled) => update({ buttonEnabled })}
          />
        </div>
      )}
      {section.kind !== 'footer' && section.kind !== 'brands' && section.buttonEnabled && (
        <Field label="Button text">
          <input
            value={section.buttonLabel}
            maxLength={60}
            onChange={(event) => update({ buttonLabel: event.target.value })}
            className={inputClass}
          />
        </Field>
      )}
      {hasProducts && (
        <SelectionEditor
          value={section.selection}
          quickTab={section.kind === 'products' || section.kind === 'hero' ? tabKey : undefined}
          quickTabTitle={tabTitle}
          onChange={(selection) => update({ selection })}
        />
      )}
      {section.kind === 'brands' && <PopularBrandPicker key={section.id} items={section.items} onChange={items => update({ items })} />}
      {section.kind === 'categories' && (
        <div className="space-y-3">
          {/* Admins often open a tiles section expecting to add products. */}
          <p className="rounded-xl bg-blue-50 px-3 py-2 text-xs text-blue-800">
            This section shows category tiles only. To show products (for example fish, including pre-order fish),
            add a new section with <strong>Section type: Products</strong> in “Add content”.
          </p>
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-800">
              Category tiles · {section.items.length}/{section.id === CHRISTMAS_CARDS_ID ? 3 : 40}
            </h3>
            <button
              type="button"
              disabled={section.items.length >= (section.id === CHRISTMAS_CARDS_ID ? 3 : 40)}
              onClick={() => {
                const item = createItem(
                  `item-${crypto.randomUUID()}`,
                  'New category',
                );
                item.selection.mode = 'manual';
                update({ items: [...section.items, item] });
              }}
              className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 disabled:opacity-30"
            >
              + Add category
            </button>
          </div>
          {section.items.map((item, index) => (
            <div key={item.id} className="rounded-xl border border-slate-200 p-4">
              <div className="mb-3 flex justify-end">
                <Toggle label="Visible tile" checked={item.enabled} onChange={enabled => updateItem(index, { enabled })} />
              </div>
              <details>
              <summary className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-slate-800">
                {/* The picture the app shows on this card, so a tile with no
                    image stands out without opening it. */}
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.imageUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-slate-100 object-contain" />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 text-[9px] font-medium text-slate-400">
                    No image
                  </span>
                )}
                <span>
                  {index + 1}. {item.title}
                  {!item.enabled && ' · hidden'}
                </span>
              </summary>
              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex gap-3 text-xs">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveItem(index, -1)}
                      className="disabled:opacity-20"
                    >
                      Move up
                    </button>
                    <button
                      type="button"
                      disabled={index === section.items.length - 1}
                      onClick={() => moveItem(index, 1)}
                      className="disabled:opacity-20"
                    >
                      Move down
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        update({ items: section.items.filter((i) => i.id !== item.id) })
                      }
                      className="text-red-600"
                    >
                      Remove
                    </button>
                  </div>
                </div>
                {tabKey === 'fresh' && section.kind !== 'footer' && (
        <div className="space-y-3 rounded-xl bg-slate-50 p-4">
          <Field label="Show this section in" hint="Choose the destination, then edit its title and product selection below. Village origin must be verified by you.">
            <select className={inputClass} value={freshSectionPlacement(section, sections)}
              onChange={event => update({ freshPlacement: event.target.value as HomeContentSection['freshPlacement'] })}>
              <option value="intro">Above the choices</option>
              <option value="everyday">{freshTabTitle(freshTabs, 'everyday')}</option>
              <option value="fruits">{freshTabTitle(freshTabs, 'fruits')}</option>
              <option value="village">{freshTabTitle(freshTabs, 'village')}</option>
              <option value="both">All three choices</option>
            </select>
          </Field>
          {['products', 'hero'].includes(section.kind) && <button type="button" className="text-sm font-semibold text-blue-600"
            onClick={() => update({ selection: { mode: 'manual', productIds: section.selection.productIds, categoryIds: [], storeIds: [], includeTerms: [], excludeTerms: [], discountedOnly: false } })}>Choose exact products for this section</button>}
        </div>
      )}
      {section.kind === 'products' && <div className="space-y-4 rounded-2xl bg-slate-50 p-4">
        <Field label="Section design">
          <select className={inputClass} value={section.style ?? ''} onChange={event => update({ style: event.target.value as 'plain' | 'band' })}>
            <option value="" disabled>Current design</option>
            <option value="plain">Plain section</option>
            <option value="band">Designed band</option>
          </select>
        </Field>
        {section.style === 'band' && <>
          <p className="text-sm text-slate-600">Full-width colour, artwork on the right and white product cards. Transparent PNG or WebP artwork works best.</p>
          <Field label="Premium band theme" hint="Design for a dark background. Custom colours remain available when no theme is chosen.">
            <select className={inputClass} value={section.bandTheme ?? ''} onChange={event => update({ bandTheme: event.target.value ? event.target.value as BandTheme : undefined, ...(!section.imageUrl ? { imageAspectRatio: 390 / 118 } : {}) })}>
              <option value="">Custom colour (existing design)</option>
              {(Object.keys(BAND_THEMES) as BandTheme[]).map(key => <option key={key} value={key}>{BAND_THEME_NAMES[key]}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-3 gap-2">{(Object.keys(BAND_THEMES) as BandTheme[]).map(key => <button key={key} type="button" aria-pressed={section.bandTheme === key}
            onClick={() => update({ bandTheme: key, ...(!section.imageUrl ? { imageAspectRatio: 390 / 118 } : {}) })}
            style={{ background: `linear-gradient(${BAND_THEMES[key].top}, ${BAND_THEMES[key].bottom})`, color: BAND_THEMES[key].title }} className="rounded-xl border-2 border-transparent p-3 text-xs font-semibold aria-pressed:border-blue-500">{BAND_THEME_NAMES[key]}</button>)}</div>

          <div className="flex flex-wrap gap-2">{[
            { name: 'Nati peach', backgroundColor: '#FBE0C2', textColor: '#7A2E10' },
            { name: 'Coastal blue', backgroundColor: '#CBE6F2', textColor: '#0B3D5C' },
            { name: 'Eggshell yellow', backgroundColor: '#FFF0C8', textColor: '#6B3D00' },
          ].map(preset => <button key={preset.name} type="button" className="rounded-xl border px-3 py-2 text-sm font-semibold"
            style={{ backgroundColor: preset.backgroundColor, color: preset.textColor }}
            onClick={() => update({ bandTheme: undefined, backgroundColor: preset.backgroundColor, textColor: preset.textColor })}>{preset.name}</button>)}</div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Band background colour" hint="Six-digit hex. Setting it switches off the theme above.">
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Pick band background colour" className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-200"
                  value={/^#[0-9a-f]{6}$/i.test(section.backgroundColor) ? section.backgroundColor : '#FBE0C2'}
                  onChange={event => update({ bandTheme: undefined, backgroundColor: event.target.value.toUpperCase() })} />
                <input className={inputClass} value={section.backgroundColor} placeholder="#FBE0C2" maxLength={7}
                  onChange={event => update({ bandTheme: undefined, backgroundColor: event.target.value })} />
              </div>
            </Field>
            <Field label="Heading and supporting text colour" hint="Six-digit hex. The product text and cart buttons keep their app colours.">
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Pick heading text colour" className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-200"
                  value={/^#[0-9a-f]{6}$/i.test(section.textColor ?? '') ? section.textColor : '#7A2E10'}
                  onChange={event => update({ textColor: event.target.value.toUpperCase() })} />
                <input className={inputClass} value={section.textColor ?? ''} placeholder="#7A2E10" maxLength={7} onChange={event => update({ textColor: event.target.value })} />
              </div>
            </Field>
            <Field label="View All button colour" hint="Six-digit hex. Leave empty for white; the label turns white on dark colours.">
              <div className="flex items-center gap-2">
                <input type="color" aria-label="Pick View All button colour" className="h-11 w-12 shrink-0 cursor-pointer rounded-lg border border-slate-200"
                  value={/^#[0-9a-f]{6}$/i.test(section.viewAllColor ?? '') ? section.viewAllColor : '#FFFFFF'}
                  onChange={event => update({ viewAllColor: event.target.value.toUpperCase() })} />
                <input className={inputClass} value={section.viewAllColor ?? ''} placeholder="#FFFFFF" maxLength={7} onChange={event => update({ viewAllColor: event.target.value || undefined })} />
              </div>
            </Field>
          </div>
          <div className="relative overflow-hidden rounded-xl p-5" style={{ background: premiumPalette ? `linear-gradient(${premiumPalette.top}, ${premiumPalette.bottom})` : /^#[0-9a-f]{6}$/i.test(section.backgroundColor) ? section.backgroundColor : '#FBE0C2', color: premiumPalette?.title || (/^#[0-9a-f]{6}$/i.test(section.textColor ?? '') ? section.textColor : '#7A2E10') }}>
            <div className="flex min-h-24 items-center gap-3">
              <div className="min-w-0 flex-1"><p className="break-words text-xl font-bold">{section.title || 'Section title'}</p><p className="break-words text-sm">{section.subtitle}</p></div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {(section.bandTheme ? section.imageUrl : bandImage) && <img src={section.bandTheme ? section.imageUrl : bandImage} alt="" className="max-h-28 w-1/3 object-contain" />}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3" aria-hidden="true">{[1, 2, 3].map(id => <div key={id} className="h-24 rounded-2xl bg-white" />)}</div>
            <p className="mt-2 text-xs">Layout preview · product cards use your selected items</p>
          </div>
        </>}
      </div>}
      <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Tile title" hint="Custom label, for example Rice & Atta. Choose its catalogue contents below.">
                    <input
                      value={item.title}
                      maxLength={120}
                      onChange={(event) => updateItem(index, { title: event.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  <div className="space-y-1.5 sm:col-span-2">
                    <span className="text-xs font-semibold text-slate-600">
                      Tile image
                    </span>
                    <div className="flex items-center gap-4">
                      <ProductImageUpload imageUrl={item.imageUrl} bucket="categories" onChange={(url) => updateItem(index, { imageUrl: url })} />
                      <span className="text-xs leading-5 text-slate-500">
                        Click the box to upload a JPG, PNG or WebP (up to 5 MB). It appears on this card in the app after you publish.
                        {!item.imageUrl && (section.id === CHRISTMAS_CARDS_ID ? ' Upload your artwork to fill the white image area.' : ' Until then the app uses a product photo from this tile, or just the name.')}
                      </span>
                    </div>
                  </div>
                  <Field label="Image URL">
                    <input
                      type="url"
                      value={item.imageUrl}
                      onChange={(event) => updateItem(index, { imageUrl: event.target.value })}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Tile color">
                    <input
                      value={item.backgroundColor}
                      maxLength={7}
                      onChange={(event) =>
                        updateItem(index, { backgroundColor: event.target.value })
                      }
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Short description">
                    <input
                      value={item.description}
                      maxLength={300}
                      onChange={(event) => updateItem(index, { description: event.target.value })}
                      className={inputClass}
                    />
                  </Field>
                </div>
                <SelectionEditor
                  categoryTile
                  quickTab={tabKey}
                  quickTabTitle={tabTitle}
                  value={item.selection}
                  onChange={(selection) => updateItem(index, { selection })}
                />
              </div>
              </details>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
