'use client';

import { FRAME_FROM, FRAME_TO, TALL_MAX_CARDS, type SlidingRow } from '../../../../../packages/home-content/slidingBanners.js';
import { CardsPreview } from '../category-cards/CardsPreview';
import { CategoryCardFields } from '../category-cards/CategoryCardFields';
import { newCard } from '../category-cards/rows';
import { LABEL } from '../home-fields/HomeFields';
import { RowEditor, moved } from '../sliding-banners/RowEditor';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';

interface Props { row: SlidingRow; options: SpotlightCardsAdminResponse; onChange: (next: Partial<SlidingRow>) => void; onError: (message: string) => void }

export function CardRowBlockEditor({ row, options, onChange, onError }: Props) {
  if (row.layout !== 'tall') return <RowEditor row={row} options={options} onChange={onChange} onError={onError} hidePlacement />;
  const spotlight = row.look === 'spotlight';
  const frame: [string, string] = [row.frameFrom ?? FRAME_FROM, row.frameTo ?? FRAME_TO];
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-lg font-bold text-slate-900">{spotlight ? 'Spotlight cards' : 'Category cards'}</h2>
      <p className="text-sm text-slate-600">{spotlight ? 'Large cards with the name in a white tab, three and a half across.' : 'Small upright cards that slide sideways.'}</p>
      {!spotlight && (
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={row.frame === true} onChange={(e) => onChange({ frame: e.target.checked })} /> Coloured border</label>
          {row.frame && (['frameFrom', 'frameTo'] as const).map((key, i) => (
            <label key={key} className={LABEL}>{i ? 'Border bottom' : 'Border top'}<input type="color" value={frame[i]} onChange={(e) => onChange({ [key]: e.target.value.toUpperCase() })} /></label>
          ))}
        </div>
      )}
      {!spotlight && row.cards.length > 0 && <CardsPreview cards={row.cards} frame={row.frame ? frame : undefined} />}
      {row.cards.map((card, index) => (
        <div key={index} className="flex flex-col gap-3 rounded-xl border border-border p-4">
          <CategoryCardFields card={card} options={options} onError={onError}
            onChange={(next) => onChange({ cards: row.cards.map((item, i) => (i === index ? { ...item, ...next } : item)) })} />
          <div className="flex gap-3 text-xs text-muted">
            <button type="button" disabled={index === 0} onClick={() => onChange({ cards: moved(row.cards, index, -1) })}>Move left</button>
            <button type="button" disabled={index === row.cards.length - 1} onClick={() => onChange({ cards: moved(row.cards, index, 1) })}>Move right</button>
            <button type="button" className="text-red-600" onClick={() => onChange({ cards: row.cards.filter((_, i) => i !== index) })}>Remove card</button>
          </div>
        </div>
      ))}
      {row.cards.length < TALL_MAX_CARDS && <button type="button" className="self-start rounded-lg border border-border px-3 py-2 text-sm" onClick={() => onChange({ cards: [...row.cards, newCard()] })}>Add card</button>}
    </div>
  );
}
