'use client';

import { SLIDING_TITLE_MAX, type SlidingCard } from '../../../../../packages/home-content/slidingBanners.js';
import { FIELD, LABEL, Picture } from '../home-fields/HomeFields';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';
import { CardDestination } from './CardDestination';

interface Props { card: SlidingCard; options: SpotlightCardsAdminResponse; onChange: (next: Partial<SlidingCard>) => void; onError: (message: string) => void }

export function CategoryCardFields({ card, options, onChange, onError }: Props) {
  const colour = (key: 'bgFrom' | 'bgTo', label: string) => (
    <label className={LABEL}>{label}<input type="color" value={card[key]} onChange={(e) => onChange({ [key]: e.target.value.toUpperCase() })} /></label>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className={LABEL}>Name
        <input className={FIELD} maxLength={SLIDING_TITLE_MAX} value={card.title} onChange={(e) => onChange({ title: e.target.value })} />
      </label>
      <div className="flex items-end gap-4">{colour('bgFrom', 'Top colour')}{colour('bgTo', 'Bottom colour')}</div>
      <div className={LABEL}>Text colour
        <div className="flex items-center gap-2">
          <input type="color" aria-label="Pick the text colour" value={/^#[0-9A-Fa-f]{6}$/.test(card.titleColor ?? '') ? card.titleColor : '#FFFFFF'} onChange={(e) => onChange({ titleColor: e.target.value.toUpperCase() })} />
          <input className={FIELD} aria-label="Text colour code" placeholder="#FFFFFF" maxLength={7} value={card.titleColor ?? ''} onChange={(e) => onChange({ titleColor: e.target.value.trim() })} />
          {card.titleColor ? <button type="button" className="shrink-0 text-xs text-muted" onClick={() => onChange({ titleColor: '' })}>Use white</button> : null}
        </div>
      </div>
      <CardDestination card={card} options={options} onChange={onChange} />
      <Picture label="Picture (fills the card, 270 × 345 px)" value={card.bgImageUrl ?? ''} onChange={(bgImageUrl) => onChange({ bgImageUrl })} onError={onError} />
      <Picture label="Product cut-out, transparent, 270 × 180 px (optional)" value={card.imageUrl} onChange={(imageUrl) => onChange({ imageUrl })} onError={onError} />
    </div>
  );
}
