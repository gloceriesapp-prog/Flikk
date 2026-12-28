'use client';

import { SPOTLIGHT_TARGET_TYPES, type SpotlightTargetType } from '../../../../../packages/home-content/spotlightCards.js';
import { uploadSpotlightImage } from '../spotlight-cards/api';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';

export const TARGET_LABEL: Record<SpotlightTargetType, string> = {
  category: 'A category', subcategory: 'A subcategory', home_tab: 'A quick category tab',
  home_section: "A section's picked products", deal_zone: 'Deal Zone', search: 'Search', store_tab: 'Stores tab',
};
export const FIELD = 'rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink';
export const LABEL = 'flex flex-col gap-1.5 text-xs font-medium text-ink';
export interface TargetFields { targetType: SpotlightTargetType; targetId: string; targetParentId: string }

export function Picture({ label, value, onChange, onError }: { label: string; value: string; onChange: (url: string) => void; onError: (message: string) => void }) {
  return (
    <div className={LABEL}>
      {label}
      <input className={FIELD} placeholder="https:// link, or choose a file" value={value} onChange={(e) => onChange(e.target.value)} />
      <input type="file" aria-label={`Upload ${label}`} accept="image/png,image/webp,image/jpeg" onChange={(e) => {
        const file = e.target.files?.[0];
        if (file) void uploadSpotlightImage(file).then(onChange).catch((err: Error) => onError(err.message || 'Upload failed.'));
      }} />
    </div>
  );
}

export function Destination({ item, options, onChange }: { item: TargetFields; options: SpotlightCardsAdminResponse; onChange: (next: Partial<TargetFields>) => void }) {
  const choices: { id: string; label: string; parent?: string }[] =
    item.targetType === 'category' ? options.categories.map((c) => ({ id: c.id, label: c.name }))
      : item.targetType === 'subcategory' ? options.subcategories.map((s) => ({ id: s.id, label: s.label, parent: s.categoryId }))
        : item.targetType === 'home_tab' ? options.tabs.map((t) => ({ id: t.id, label: t.name }))
          : item.targetType === 'home_section' ? options.sections.map((s) => ({ id: s.key, label: s.title }))
            : [];
  return (
    <>
      <label className={LABEL}>Opens
        <select className={FIELD} value={item.targetType} onChange={(e) => onChange({ targetType: e.target.value as SpotlightTargetType, targetId: '', targetParentId: '' })}>
          {SPOTLIGHT_TARGET_TYPES.map((type) => <option key={type} value={type}>{TARGET_LABEL[type]}</option>)}
        </select>
      </label>
      {['category', 'subcategory', 'home_tab', 'home_section'].includes(item.targetType) && (
        <label className={LABEL}>Choose
          <select className={FIELD} value={item.targetId} onChange={(e) => onChange({ targetId: e.target.value, targetParentId: choices.find((c) => c.id === e.target.value)?.parent ?? '' })}>
            <option value="">Choose…</option>
            {choices.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
      )}
    </>
  );
}
