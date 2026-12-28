'use client';

import {
  SLIDING_ALL_PLACEMENTS, SLIDING_ALL_SCREEN, SLIDING_MAX_CARDS, SLIDING_TAB_PLACEMENTS, type SlidingCard, type SlidingRow,
} from '../../../../../packages/home-content/slidingBanners.js';
import { FIELD, LABEL } from '../home-fields/HomeFields';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';
import { CardEditor } from './CardEditor';
import { CardPreview } from './CardPreview';

const newCard = (): SlidingCard => ({ title: '', subtitle: '', buttonLabel: 'Shop now', imageUrl: '', imageFit: 'corner', bgFrom: '#0E3C02', bgTo: '#082501', targetType: 'search', targetId: '', targetParentId: '' });

export function moved<T>(list: T[], index: number, by: number): T[] {
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(index + by, 0, item!);
  return next;
}

interface Props { row: SlidingRow; options: SpotlightCardsAdminResponse; onChange: (next: Partial<SlidingRow>) => void; onError: (message: string) => void; hidePlacement?: boolean }

export function RowEditor({ row, options, onChange, onError, hidePlacement = false }: Props) {
  const onAll = row.screen === SLIDING_ALL_SCREEN;
  const placements = onAll
    ? [...SLIDING_ALL_PLACEMENTS, ...options.sections.map((s) => ({ id: s.key, label: `Below section: ${s.title}` }))]
    : SLIDING_TAB_PLACEMENTS;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {!hidePlacement && <>
        <label className={LABEL}>Screen
          <select className={FIELD} value={row.screen} onChange={(e) => onChange({ screen: e.target.value, placement: 'top' })}>
            <option value={SLIDING_ALL_SCREEN}>Home (All)</option>
            {options.tabs.map((tab) => <option key={tab.id} value={tab.id}>Quick category: {tab.name}</option>)}
          </select>
        </label>
        <label className={LABEL}>Where
          <select className={FIELD} value={row.placement} onChange={(e) => onChange({ placement: e.target.value })}>
            {placements.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        </>}
        <label className={LABEL}>Moves on by itself
          <select className={FIELD} value={row.seconds} onChange={(e) => onChange({ seconds: Number(e.target.value) })}>
            <option value={0}>No, only when swiped</option>
            {[2, 3, 4, 5, 6, 8, 10].map((n) => <option key={n} value={n}>Every {n} seconds</option>)}
          </select>
        </label>
      </div>

      {row.cards.length > 0 && <div className="flex gap-3 overflow-x-auto pb-1" aria-label="Preview">{row.cards.map((card, i) => <CardPreview key={i} card={card} />)}</div>}

      {row.cards.map((card, index) => (
        <div key={index} className="flex flex-col gap-3 rounded-xl border border-border p-4">
          <CardEditor card={card} options={options} onError={onError}
            onChange={(next) => onChange({ cards: row.cards.map((item, i) => (i === index ? { ...item, ...next } : item)) })} />
          <div className="flex gap-3 text-xs text-muted">
            <button type="button" disabled={index === 0} onClick={() => onChange({ cards: moved(row.cards, index, -1) })}>Move left</button>
            <button type="button" disabled={index === row.cards.length - 1} onClick={() => onChange({ cards: moved(row.cards, index, 1) })}>Move right</button>
            <button type="button" className="text-red-600" onClick={() => onChange({ cards: row.cards.filter((_, i) => i !== index) })}>Remove card</button>
          </div>
        </div>
      ))}
      {row.cards.length < SLIDING_MAX_CARDS && <button type="button" className="self-start rounded-lg border border-border px-3 py-2 text-sm" onClick={() => onChange({ cards: [...row.cards, newCard()] })}>Add card</button>}
    </div>
  );
}
