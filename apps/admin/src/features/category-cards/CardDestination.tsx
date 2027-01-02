'use client';

import { FRESH_PAGES, MEAT_PAGES, type SlidingCard } from '../../../../../packages/home-content/slidingBanners.js';
import { SPOTLIGHT_TARGET_TYPES } from '../../../../../packages/home-content/spotlightCards.js';
import { FIELD, LABEL, TARGET_LABEL } from '../home-fields/HomeFields';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';

interface Props { card: SlidingCard; options: SpotlightCardsAdminResponse; onChange: (next: Partial<SlidingCard>) => void }

/** Where a card opens. A Meat or Fresh page is one choice; the rest may need a second pick. */
export function CardDestination({ card, options, onChange }: Props) {
  const choices: { id: string; label: string; parent?: string }[] =
    card.targetType === 'category' ? options.categories.map((c) => ({ id: c.id, label: c.name }))
      : card.targetType === 'subcategory' ? options.subcategories.map((s) => ({ id: s.id, label: s.label, parent: s.categoryId }))
        : card.targetType === 'home_tab' ? options.tabs.map((t) => ({ id: t.id, label: t.name }))
          : card.targetType === 'home_section' ? options.sections.map((s) => ({ id: s.key, label: s.title }))
            : [];
  return (
    <>
      <label className={LABEL}>Opens
        <select className={FIELD} value={card.targetType === 'meat_group' || card.targetType === 'fresh_group' ? `${card.targetType}:${card.targetId}` : card.targetType}
          onChange={(e) => {
            const [type, id = ''] = e.target.value.split(':');
            onChange({ targetType: type as SlidingCard['targetType'], targetId: id, targetParentId: '' });
          }}>
          {SPOTLIGHT_TARGET_TYPES.map((type) => <option key={type} value={type}>{TARGET_LABEL[type]}</option>)}
          {MEAT_PAGES.map((page) => <option key={page.id} value={`meat_group:${page.id}`}>Meat page: {page.label}</option>)}
          {FRESH_PAGES.map((page) => <option key={page.id} value={`fresh_group:${page.id}`}>Fresh page: {page.label}</option>)}
        </select>
      </label>
      {['category', 'subcategory', 'home_tab', 'home_section'].includes(card.targetType) && (
        <label className={LABEL}>Choose
          <select className={FIELD} value={card.targetId} onChange={(e) => onChange({ targetId: e.target.value, targetParentId: choices.find((c) => c.id === e.target.value)?.parent ?? '' })}>
            <option value="">Choose…</option>
            {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
      )}
    </>
  );
}
