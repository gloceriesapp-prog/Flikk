'use client';

import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { CHRISTMAS_CARDS_ID, freshSectionPlacement, freshTabTitle, categoryCardStyle, createItem, type CategoryCardStyle, type HomeContentKey, type HomeContentSection, type HomeContentItem, type FreshTabs } from '@/lib/homeContent';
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
  const hasProducts = ['products', 'hero', 'stores', 'banner'].includes(section.kind);
  const cardStyle = categoryCardStyle(section, tabKey);
  const photoCards = section.kind === 'categories' && cardStyle === 'photo';
  return (
    <div className="space-y-6">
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
      {['banner', 'hero', 'festival'].includes(section.kind) && (
        <div className="space-y-4 rounded-2xl bg-slate-50 p-4">
          {section.kind === 'banner' ? <p className="text-sm leading-6 text-slate-600">This image appears at this section’s position in the tab. Add more image ads with Add content, and use Up / Down to choose where each appears. Visible in app controls this ad independently.</p> : null}
          <ProductImageUpload imageUrl={section.imageUrl} bucket="banners" onChange={(url) => update({ imageUrl: url })} />
          <Field
            label="Image URL"
            hint="Public HTTPS image. Change the URL when replacing an image to refresh customer caches."
          >
            <input
              type="url"
              value={section.imageUrl}
              onChange={(event) => update({ imageUrl: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Image aspect ratio" hint={section.kind === 'hero'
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
          <Toggle
            label="Fade the left and bottom edges into the background"
            checked={section.imageFade}
            onChange={(imageFade) => update({ imageFade })}
          />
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
