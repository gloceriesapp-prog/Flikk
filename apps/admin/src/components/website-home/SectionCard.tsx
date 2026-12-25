'use client';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, Trash2 } from '@/components/icons';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import type { WebBlock } from '../../../../../packages/home-content/webHome.js';
import { SECTION_INFO } from './sections';
import { PromoCardsFields } from './PromoCardsFields';

const inputClass = 'w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10';
const iconButton = 'grid h-9 w-9 place-items-center rounded-xl border border-border text-ink hover:bg-accent disabled:opacity-30';

function Field({ label, value, max, onChange }: { label: string; value: string; max: number; onChange: (value: string) => void }) {
  return (
    <label className="block text-xs font-medium text-muted">
      {label}
      <input className={clsx(inputClass, 'mt-1.5')} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function SectionCard({
  block, position, total, categories, onChange, onMove, onRemove,
}: {
  block: WebBlock;
  position: number;
  total: number;
  categories: { id: string; name: string }[];
  onChange: (patch: Partial<WebBlock>) => void;
  onMove: (step: -1 | 1) => void;
  onRemove: () => void;
}) {
  const info = SECTION_INFO[block.type];
  return (
    <li className={clsx('rounded-3xl border border-border bg-card p-4', !block.visible && 'opacity-60')}>
      <div className="flex items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-sm font-semibold text-ink">{position + 1}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-ink">{info.label}</h3>
          <p className="text-xs text-muted">{info.help}</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-ink">
          <input type="checkbox" checked={block.visible} onChange={(e) => onChange({ visible: e.target.checked })} className="h-4 w-4 rounded border-border" />
          Show
        </label>
        <button type="button" className={iconButton} aria-label={`Move ${info.label} up`} disabled={position === 0} onClick={() => onMove(-1)}><ArrowUp size={16} /></button>
        <button type="button" className={iconButton} aria-label={`Move ${info.label} down`} disabled={position === total - 1} onClick={() => onMove(1)}><ArrowDown size={16} /></button>
        <button type="button" className={iconButton} aria-label={`Remove ${info.label}`} onClick={onRemove}><Trash2 size={16} /></button>
      </div>

      {(block.type === 'brands' || block.type === 'promos') && (
        <div className="mt-3 space-y-3">
          <Field label="Section title" max={80} value={block.title ?? ''} onChange={(title) => onChange({ title })} />
          {block.type === 'brands' && (
            <p className="text-xs text-muted">
              Add brands and their logos on <a href="/popular-brands" className="font-semibold text-ink underline">Popular Brands</a>. They show here in the same order.
            </p>
          )}
          {block.type === 'promos' && <PromoCardsFields cards={block.cards ?? []} onChange={(cards) => onChange({ cards })} />}
        </div>
      )}

      {block.type === 'deals' && (
        <div className="mt-3"><Field label="Shelf title" max={80} value={block.title ?? ''} onChange={(title) => onChange({ title })} /></div>
      )}

      {block.type === 'category' && (
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="block text-xs font-medium text-muted">
            Category
            <select className={clsx(inputClass, 'mt-1.5')} value={block.categoryId ?? ''} onChange={(e) => onChange({ categoryId: e.target.value })}>
              <option value="">Choose a category</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <Field label="Title (blank uses the category name)" max={80} value={block.title ?? ''} onChange={(title) => onChange({ title })} />
        </div>
      )}

      {block.type === 'banner' && (
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field label="Small heading" max={60} value={block.eyebrow ?? ''} onChange={(eyebrow) => onChange({ eyebrow })} />
          <Field label="Title" max={80} value={block.title ?? ''} onChange={(title) => onChange({ title })} />
          <Field label="Line under the title" max={140} value={block.subtitle ?? ''} onChange={(subtitle) => onChange({ subtitle })} />
          <Field label="Button text" max={24} value={block.buttonLabel ?? ''} onChange={(buttonLabel) => onChange({ buttonLabel })} />
          <Field label="Opens this page (starts with /)" max={300} value={block.link ?? ''} onChange={(link) => onChange({ link })} />
          <label className="block text-xs font-medium text-muted">
            Background colour
            <input type="color" className="mt-1.5 block h-10 w-24 rounded-xl border border-border bg-canvas" value={block.bg ?? '#F2E2B4'} onChange={(e) => onChange({ bg: e.target.value.toUpperCase() })} />
          </label>
          <div className="md:col-span-2">
            <p className="mb-1.5 text-xs font-medium text-muted">Picture (blank uses the built-in one)</p>
            <ProductImageUpload bucket="banners" small imageUrl={block.imageUrl || undefined} onChange={(imageUrl) => onChange({ imageUrl })} />
            {block.imageUrl && (
              <button type="button" className="mt-2 text-xs font-medium text-danger" onClick={() => onChange({ imageUrl: '' })}>Remove picture</button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
