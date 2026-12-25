'use client';
import { Plus, Trash2 } from '@/components/icons';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { DEFAULT_PROMOS, MAX_PROMO_CARDS, type PromoCard } from '../../../../../packages/home-content/webHome.js';

const inputClass = 'w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10';
const TEXT_FIELDS = [
  ['title', 'Title', 60],
  ['sponsor', 'Powered by (brand name, optional)', 24],
  ['subtitle', 'Line under the title', 90],
  ['buttonLabel', 'Button text', 24],
  ['link', 'Opens this page (starts with /)', 300],
] as const;

export function PromoCardsFields({ cards, onChange }: { cards: PromoCard[]; onChange: (cards: PromoCard[]) => void }) {
  const patch = (index: number, next: Partial<PromoCard>) =>
    onChange(cards.map((card, i) => (i === index ? { ...card, ...next } : card)));
  return (
    <div className="space-y-3">
      {cards.map((card, index) => (
        <fieldset key={index} className="rounded-2xl border border-border p-3">
          <legend className="px-1 text-xs font-semibold text-ink">Card {index + 1}</legend>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {TEXT_FIELDS.map(([key, label, max]) => (
              <label key={key} className="block text-xs font-medium text-muted">
                {label}
                <input className={`${inputClass} mt-1.5`} maxLength={max} value={card[key] ?? ''} onChange={(e) => patch(index, { [key]: e.target.value })} />
              </label>
            ))}
            <label className="block text-xs font-medium text-muted">
              Card colour
              <input type="color" className="mt-1.5 block h-10 w-24 rounded-xl border border-border bg-canvas" value={card.bg} onChange={(e) => patch(index, { bg: e.target.value.toUpperCase() })} />
            </label>
            <div>
              <p className="mb-1.5 text-xs font-medium text-muted">Picture</p>
              <ProductImageUpload bucket="banners" small imageUrl={card.imageUrl.startsWith('https://') ? card.imageUrl : undefined} onChange={(imageUrl) => patch(index, { imageUrl })} />
            </div>
          </div>
          <button type="button" className="mt-2 flex items-center gap-1 text-xs font-medium text-danger" onClick={() => onChange(cards.filter((_, i) => i !== index))}>
            <Trash2 size={14} /> Remove card
          </button>
        </fieldset>
      ))}
      <button type="button" disabled={cards.length >= MAX_PROMO_CARDS} onClick={() => onChange([...cards, { ...DEFAULT_PROMOS[0]!, imageUrl: '' }])}
        className="flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-sm font-medium text-ink hover:bg-accent disabled:opacity-40">
        <Plus size={16} /> Add a card
      </button>
    </div>
  );
}
