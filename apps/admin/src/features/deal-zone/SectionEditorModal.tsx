'use client';

import { useState } from 'react';
import {
  DEAL_ZONE_RULE_TYPES,
  DEAL_ZONE_SECTION_KINDS,
  type DealZoneRuleType,
  type DealZoneSectionKind,
} from '../../../../../packages/home-content/dealZone.js';
import type { DealZoneSectionDTO } from './types';

interface Props {
  initial: DealZoneSectionDTO | null;
  nextSortIndex: number;
  busy: boolean;
  onSave: (draft: Omit<DealZoneSectionDTO, 'id' | 'items'>, id?: string) => Promise<void>;
  onClose: () => void;
}

export function SectionEditorModal({ initial, nextSortIndex, busy, onSave, onClose }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [subtitle, setSubtitle] = useState(initial?.subtitle ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [kind, setKind] = useState<DealZoneSectionKind>(initial?.kind ?? 'rail');
  const [ruleType, setRuleType] = useState<DealZoneRuleType>(initial?.ruleType ?? 'manual');
  const [ruleValue, setRuleValue] = useState(initial?.ruleValue != null ? String(initial.ruleValue) : '99');
  const [highlightPrice, setHighlightPrice] = useState(initial?.highlightPrice ?? false);
  const [badgeLabel, setBadgeLabel] = useState(initial?.badgeLabel ?? '');
  const [enabled, setEnabled] = useState(initial?.enabled ?? true);
  const [startsAt, setStartsAt] = useState(initial?.startsAt ? initial.startsAt.slice(0, 16) : '');
  const [endsAt, setEndsAt] = useState(initial?.endsAt ? initial.endsAt.slice(0, 16) : '');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await onSave(
      {
        title: title.trim(),
        subtitle: subtitle.trim() || null,
        slug: (slug.trim() || title.trim()).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-|-$/g, ''),
        kind,
        ruleType,
        ruleValue: ruleType === 'manual' ? null : Number(ruleValue || 0),
        highlightPrice,
        badgeLabel: badgeLabel.trim() || null,
        enabled,
        sortIndex: initial?.sortIndex ?? nextSortIndex,
        startsAt: startsAt ? new Date(startsAt).toISOString() : null,
        endsAt: endsAt ? new Date(endsAt).toISOString() : null,
      },
      initial?.id,
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form onSubmit={(e) => void submit(e)} className="flex w-full max-w-lg flex-col gap-4 rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">{initial ? 'Edit Deal Zone section' : 'New Deal Zone section'}</h2>
          <button type="button" onClick={onClose} className="text-xs font-medium text-muted hover:text-ink">Close</button>
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
          Title
          <input required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-lg border border-border px-3 py-2 text-sm text-ink" />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Subtitle
            <input maxLength={120} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} className="rounded-lg border border-border px-3 py-2 text-sm text-ink" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Slug (auto if blank)
            <input maxLength={48} disabled={Boolean(initial)} value={slug} onChange={(e) => setSlug(e.target.value)} className="rounded-lg border border-border px-3 py-2 text-sm font-mono text-ink disabled:bg-canvas" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Placement
            <select value={kind} onChange={(e) => setKind(e.target.value as DealZoneSectionKind)} className="rounded-lg border border-border px-3 py-2 text-sm text-ink">
              {DEAL_ZONE_SECTION_KINDS.map((k) => (
                <option key={k} value={k}>{k === 'rail' ? 'Horizontal rail' : 'Sticky grid tab'}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Auto-fill rule
            <select value={ruleType} onChange={(e) => setRuleType(e.target.value as DealZoneRuleType)} className="rounded-lg border border-border px-3 py-2 text-sm text-ink">
              {DEAL_ZONE_RULE_TYPES.map((r) => (
                <option key={r} value={r}>
                  {r === 'manual' ? 'Manual picks only' : r === 'max_price' ? 'Max price (₹)' : 'Min discount (%)'}
                </option>
              ))}
            </select>
          </label>
        </div>

        {ruleType !== 'manual' && (
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            {ruleType === 'max_price' ? 'Maximum price (₹)' : 'Minimum discount (%)'}
            <input type="number" min={0} step="1" value={ruleValue} onChange={(e) => setRuleValue(e.target.value)} className="rounded-lg border border-border px-3 py-2 text-sm text-ink" />
          </label>
        )}

        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
          Bottom promo strip label (optional)
          <input maxLength={40} placeholder="e.g. Combo Deals" value={badgeLabel} onChange={(e) => setBadgeLabel(e.target.value)} className="rounded-lg border border-border px-3 py-2 text-sm text-ink" />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Starts at (optional)
            <input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="rounded-lg border border-border px-3 py-2 text-xs text-ink" />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Ends at (optional)
            <input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} className="rounded-lg border border-border px-3 py-2 text-xs text-ink" />
          </label>
        </div>

        <div className="flex flex-wrap gap-5 text-sm text-ink">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            Active
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={highlightPrice} onChange={(e) => setHighlightPrice(e.target.checked)} />
            Yellow price highlight
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="rounded-[10px] border border-border px-4 py-2 text-sm font-medium text-ink">Cancel</button>
          <button type="submit" disabled={busy || !title.trim()} className="rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
            {busy ? 'Saving…' : initial ? 'Save changes' : 'Create section'}
          </button>
        </div>
      </form>
    </div>
  );
}
