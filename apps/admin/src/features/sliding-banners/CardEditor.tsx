'use client';

import { SLIDING_BUTTON_MAX, SLIDING_SUBTITLE_MAX, SLIDING_TITLE_MAX, type SlidingCard } from '../../../../../packages/home-content/slidingBanners.js';
import { Destination, FIELD, LABEL, Picture, type TargetFields } from '../home-fields/HomeFields';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';

interface Props { card: SlidingCard; options: SpotlightCardsAdminResponse; onChange: (next: Partial<SlidingCard>) => void; onError: (message: string) => void }

export function CardEditor({ card, options, onChange, onError }: Props) {
  const text = (key: 'title' | 'subtitle' | 'buttonLabel', label: string, max: number) => (
    <label className={LABEL}>{label}
      <input className={FIELD} maxLength={max} value={card[key]} onChange={(e) => onChange({ [key]: e.target.value })} />
    </label>
  );
  const colour = (key: 'bgFrom' | 'bgTo', label: string) => (
    <label className={LABEL}>{label}<input type="color" value={card[key]} onChange={(e) => onChange({ [key]: e.target.value.toUpperCase() })} /></label>
  );
  return (
    <div className="grid flex-1 gap-3 sm:grid-cols-2">
      {text('title', 'Title', SLIDING_TITLE_MAX)}
      {text('subtitle', 'Text under the title', SLIDING_SUBTITLE_MAX)}
      {text('buttonLabel', 'Button text (empty for none)', SLIDING_BUTTON_MAX)}
      <div className="flex items-end gap-4">{colour('bgFrom', 'Top colour')}{colour('bgTo', 'Bottom colour')}</div>
      {/* Wide cards never offer the Meat pages, so the narrower type holds. */}
      <Destination item={card as TargetFields} options={options} onChange={onChange} />
      <Picture label="Picture" value={card.imageUrl} onChange={(imageUrl) => onChange({ imageUrl })} onError={onError} />
      <label className={LABEL}>Picture sits
        <select className={FIELD} value={card.imageFit} onChange={(e) => onChange({ imageFit: e.target.value as SlidingCard['imageFit'] })}>
          <option value="corner">In the bottom-right corner (cut-out, about 430 × 310)</option>
          <option value="cover">Over the whole card (about 696 × 480)</option>
        </select>
      </label>
    </div>
  );
}
