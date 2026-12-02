'use client';

import { ArrowDown, ArrowUp, Trash2 } from '@/components/icons';
import { ProductPinPicker } from '@/components/home/ProductPinPicker';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import type { Product } from '@/lib/types';
import { defaultCardPage, type CardPageConfig, type CardPageSection } from '../../../../../packages/today-grid/cardPage.js';

const field = 'w-full rounded-lg border border-border bg-canvas px-2.5 py-2 text-sm text-ink';
export function CardPageEditor({ value, onChange, products, categories, onUploadingChange }: {
  value?: CardPageConfig | null; onChange: (page: CardPageConfig) => void;
  products: Product[]; categories: string[]; onUploadingChange: (slot: string, uploading: boolean) => void;
}) {
  const page = value ?? defaultCardPage();
  const patch = (change: Partial<CardPageConfig>) => onChange({ ...page, ...change });
  const update = (id: string, change: Partial<CardPageSection>) => patch({ sections: page.sections.map(section => section.id === id ? { ...section, ...change } : section) });
  function move(index: number, direction: number) {
    const sections = [...page.sections];
    const destination = index + direction;
    if (destination < 0 || destination >= sections.length) return;
    [sections[index], sections[destination]] = [sections[destination], sections[index]];
    patch({ sections });
  }
  return <section className="rounded-2xl border border-border p-4" aria-label="Destination page editor">
    <label className="flex items-center gap-2 font-semibold text-ink">
      <input type="checkbox" checked={value?.enabled === true} onChange={event => patch({ enabled: event.target.checked })} />
      Custom destination page
    </label>
    <p className="mt-1 text-xs text-muted">Enable to open your own page when this bento card is tapped. Off keeps its existing destination. Changes go live only after Save draft and Publish.</p>
    {value?.enabled && <div className="mt-4 flex flex-col gap-3">
      <label className="text-xs font-medium text-muted">Page title <input className={field} maxLength={80} value={page.title} placeholder="Blank uses the card title" onChange={event => patch({ title: event.target.value })} /></label>
      <label className="text-xs font-medium text-muted">Page subtitle <input className={field} maxLength={160} value={page.subtitle} onChange={event => patch({ subtitle: event.target.value })} /></label>
      <label className="text-xs font-medium text-muted">Page background <input type="color" value={page.backgroundColor ?? '#FFFFFF'} onChange={event => patch({ backgroundColor: event.target.value })} className="ml-3 h-8 w-12 rounded border border-border" /></label>
      <label className="flex items-center gap-2 text-xs text-ink"><input type="checkbox" checked={page.showHeader} onChange={event => patch({ showHeader: event.target.checked })} /> Show the page banner configured above</label>
      <p className="text-xs text-muted">Sections · {page.sections.length}/8. Products use live prices and only shops that deliver to the customer.</p>
      {page.sections.map((section, index) => <div key={section.id} className="space-y-3 rounded-xl border border-border bg-white p-3">
        <div className="flex items-center justify-between gap-2">
          <strong className="text-xs capitalize">{index + 1}. {section.kind === 'banner' ? 'Image banner' : section.kind}</strong>
          <div className="flex items-center gap-1">
            <button type="button" aria-label="Move section up" disabled={index === 0} onClick={() => move(index, -1)} className="icon-btn disabled:opacity-30"><ArrowUp size={15} /></button>
            <button type="button" aria-label="Move section down" disabled={index === page.sections.length - 1} onClick={() => move(index, 1)} className="icon-btn disabled:opacity-30"><ArrowDown size={15} /></button>
            <button type="button" aria-label="Remove section" onClick={() => patch({ sections: page.sections.filter(item => item.id !== section.id) })} className="icon-btn text-danger"><Trash2 size={15} /></button>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={section.enabled} onChange={event => update(section.id, { enabled: event.target.checked })} /> Visible section</label>
        <label className="block text-xs text-muted">Section title<input className={field} maxLength={80} value={section.title} onChange={event => update(section.id, { title: event.target.value })} /></label>
        <label className="block text-xs text-muted">Section subtitle<input className={field} maxLength={160} value={section.subtitle} onChange={event => update(section.id, { subtitle: event.target.value })} /></label>
        <label className="flex items-center gap-3 text-xs text-muted">Section background<input type="color" value={section.backgroundColor ?? '#FFFFFF'} onChange={event => update(section.id, { backgroundColor: event.target.value })} /></label>
        {section.kind === 'text' && <label className="block text-xs text-muted">Text content<textarea className={`${field} min-h-24`} maxLength={2000} value={section.body} onChange={event => update(section.id, { body: event.target.value })} /></label>}
        {section.kind === 'banner' && <div>
          <ProductImageUpload key={section.imageUrl ?? section.id} imageUrl={section.imageUrl ?? undefined} bucket="appsui" small
            onUploadingChange={uploading => onUploadingChange(section.id, uploading)} onChange={url => update(section.id, { imageUrl: url || null })} />
          <p className="mt-1 text-[11px] text-muted">Wide banner, approximately 1200 × 500 px.</p>
        </div>}
        {section.kind === 'products' && <>
          <label className="block text-xs text-muted">Product layout<select className={field} value={section.layout} onChange={event => update(section.id, { layout: event.target.value as 'grid' | 'horizontal' })}>
            <option value="grid">Grid · 3 per row</option><option value="horizontal">Horizontal scroll</option>
          </select></label>
          <p className="text-xs text-muted">Leave products blank to use this card’s live product list. Or choose specific products in your preferred order.</p>
          <ProductPinPicker productIds={section.productIds} products={products} capacity={30} onChange={productIds => update(section.id, { productIds })} />
          <label className="block text-xs text-muted">Optional category filter<select multiple className={`${field} h-24`} value={section.categories} onChange={event => update(section.id, { categories: [...event.target.selectedOptions].map(option => option.value) })}>
            {[...new Set([...section.categories, ...categories])].map(category => <option key={category} value={category}>{category}</option>)}
          </select></label>
        </>}
      </div>)}
      <div className="flex flex-wrap gap-2">
        {(['products', 'text', 'banner'] as const).map(kind => <button key={kind} type="button" disabled={page.sections.length >= 8} className="btn btn-ghost disabled:opacity-40" onClick={() => patch({ sections: [...page.sections, {
          ...defaultCardPage().sections[0], id: `section-${crypto.randomUUID().slice(0, 8)}`, kind,
          title: kind === 'products' ? 'Explore products' : '',
        }] })}>Add {kind === 'banner' ? 'image banner' : kind}</button>)}
      </div>
    </div>}
  </section>;
}
