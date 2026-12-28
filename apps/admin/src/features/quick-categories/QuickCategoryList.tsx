'use client';

// The quick categories as the app has them: what is Live, in the app's order,
// then what is Hidden and why. Each row's switch is the one place to show or
// hide it.
import { useState } from 'react';
import { Check, ChevronDown, Pencil, Trash2 } from '@/components/icons';
import type { HomeTab } from '@/lib/types';
import {
  FESTIVAL_SHORTCUT_SETTINGS, SWEETS_SHORTCUT_SETUP, isFestivalQuickCategoryName, missingQuickCategoryEntries,
  quickCategoryStatus, sortQuickRows,
} from '@/lib/homeQuickCategoryEntries';
import { LiveSwitch } from './LiveSwitch';
import type { FestivalState } from './useQuickCategoryState';

export function isFestivalRow(tab: HomeTab, festival: FestivalState | null) {
  return isFestivalQuickCategoryName(tab.name) || tab.name.trim().toLowerCase() === festival?.title.trim().toLowerCase();
}

export function splitQuickRows(tabs: HomeTab[], options: {
  offPages: ReadonlySet<string>; festival: FestivalState | null; activeDestinations: ReadonlySet<string>;
}) {
  const rows = sortQuickRows(tabs).map(tab => {
    const destination = tab.quickCategoryId ?? tab.quickSubcategoryId;
    return {
      tab,
      status: quickCategoryStatus(tab, {
        pageEnabled: !options.offPages.has(tab.id),
        festivalEnabled: isFestivalRow(tab, options.festival) ? options.festival?.enabled : undefined,
        destinationActive: !destination || options.activeDestinations.has(destination),
      }),
    };
  });
  return { live: rows.filter(row => row.status.live), hidden: rows.filter(row => !row.status.live) };
}

interface Props {
  rows: ReturnType<typeof splitQuickRows>;
  tabs: HomeTab[];
  festival: FestivalState | null;
  selectedId: string | null;
  busy: boolean;
  onSelect: (id: string) => void;
  onToggle: (tab: HomeTab, live: boolean) => void;
  onToggleFestival: (live: boolean) => void;
  onMove: (liveIndex: number, step: -1 | 1) => void;
  onRename: (tab: HomeTab, name: string) => void;
  onDelete: (id: string) => void;
}

export function QuickCategoryList({ rows, tabs, festival, selectedId, busy, onSelect, onToggle, onToggleFestival, onMove, onRename, onDelete }: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const missing = missingQuickCategoryEntries(tabs);
  const rowClass = (id: string) => `flex cursor-pointer items-center gap-2 rounded-2xl border px-3 py-2.5 text-left ${
    id === selectedId ? 'border-ink bg-accent' : 'border-border hover:bg-accent/60'}`;

  function finishRename(tab: HomeTab) {
    if (draft.trim()) onRename(tab, draft.trim());
    setEditingId(null);
  }

  function row({ tab, status }: (typeof rows.live)[number], liveIndex: number | null) {
    return (
      <div key={tab.id} role="button" tabIndex={0} className={rowClass(tab.id)} onClick={() => onSelect(tab.id)}
        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') onSelect(tab.id); }}>
        {tab.imageUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={tab.imageUrl} alt="" className="h-8 w-8 shrink-0 rounded-lg bg-accent object-contain" />
          : <span className="h-8 w-8 shrink-0 rounded-lg border border-dashed border-border" aria-hidden="true" />}
        <span className="min-w-0 flex-1">
          {editingId === tab.id ? (
            <input autoFocus value={draft} onClick={event => event.stopPropagation()} onChange={event => setDraft(event.target.value)}
              onKeyDown={event => {
                event.stopPropagation();
                if (event.key === 'Enter') finishRename(tab);
                if (event.key === 'Escape') setEditingId(null);
              }}
              className="w-full rounded-lg border border-border bg-card px-2 py-1 text-sm text-ink" />
          ) : <span className="block truncate text-sm font-medium text-ink">{tab.name}</span>}
          {!status.live && <span className="block text-[11px] leading-tight text-muted">{status.reason}</span>}
        </span>
        {editingId === tab.id ? (
          <button type="button" aria-label={`Save ${tab.name}`} className="text-muted hover:text-success"
            onClick={event => { event.stopPropagation(); finishRename(tab); }}><Check size={14} /></button>
        ) : (
          <button type="button" aria-label={`Rename ${tab.name}`} className="text-muted hover:text-ink"
            onClick={event => { event.stopPropagation(); setEditingId(tab.id); setDraft(tab.name); }}><Pencil size={13} /></button>
        )}
        {liveIndex !== null && (
          <span className="flex flex-col">
            {([-1, 1] as const).map(step => (
              <button key={step} type="button" aria-label={`Move ${tab.name} ${step < 0 ? 'up' : 'down'}`}
                disabled={busy || (step < 0 ? liveIndex === 0 : liveIndex === rows.live.length - 1)}
                onClick={event => { event.stopPropagation(); onMove(liveIndex, step); }}
                className="text-muted hover:text-ink disabled:opacity-30">
                <ChevronDown size={13} className={step < 0 ? 'rotate-180' : ''} />
              </button>
            ))}
          </span>
        )}
        <button type="button" aria-label={`Delete ${tab.name}`} className="text-muted hover:text-danger"
          onClick={event => { event.stopPropagation(); onDelete(tab.id); }}><Trash2 size={13} /></button>
        <LiveSwitch name={tab.name} live={status.live} disabled={busy} onToggle={() => onToggle(tab, !status.live)} />
      </div>
    );
  }

  const heading = (title: string, count: number, tone: string) => (
    <p className={`mt-1 text-xs font-semibold uppercase tracking-wide ${tone}`}>{title} · {count}</p>
  );
  const festivalLive = !!festival?.enabled;
  const festivalRow = missing.festival && (
    <div role="button" tabIndex={0} className={rowClass(FESTIVAL_SHORTCUT_SETTINGS)} onClick={() => onSelect(FESTIVAL_SHORTCUT_SETTINGS)}
      onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') onSelect(FESTIVAL_SHORTCUT_SETTINGS); }}>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-ink">{festival?.title || 'Festival'}</span>
        <span className="block text-[11px] text-muted">{festivalLive ? 'Festival tab' : 'The festival tab is switched off'}</span>
      </span>
      <LiveSwitch name={festival?.title || 'Festival'} live={festivalLive} disabled={busy || !festival} onToggle={() => onToggleFestival(!festivalLive)} />
    </div>
  );

  return (
    <div className="flex flex-col gap-1.5">
      {heading('Live in app', rows.live.length + 1 + (missing.festival && festivalLive ? 1 : 0), 'text-success')}
      <a href="/app-content" className="flex items-center gap-2 rounded-2xl border border-dashed border-border px-3 py-2.5 hover:bg-accent/60">
        <span className="flex-1 text-sm font-medium text-ink">All<span className="block text-[11px] font-normal text-muted">Always first, always shown</span></span>
      </a>
      {festivalLive && festivalRow}
      {rows.live.map((item, index) => row(item, index))}
      {heading('Hidden', rows.hidden.length + (missing.sweets ? 1 : 0) + (missing.festival && !festivalLive ? 1 : 0), 'text-muted')}
      {!festivalLive && festivalRow}
      {rows.hidden.map(item => row(item, null))}
      {missing.sweets && (
        <button type="button" onClick={() => onSelect(SWEETS_SHORTCUT_SETUP)} className={rowClass(SWEETS_SHORTCUT_SETUP)}>
          <span className="text-sm font-medium text-ink">Sweets<span className="block text-[11px] font-normal text-muted">Not set up yet</span></span>
        </button>
      )}
    </div>
  );
}
