'use client';
import { useState } from 'react';
import { BAND_THEMES, BAND_THEME_NAMES, FRESH_CHOICES, freshSectionPlacement, freshTabTitle, resolveSectionStyles, type HomeContentDocument, type HomeContentKey, type FreshChoice } from '@/lib/homeContent';
import { Field, inputClass } from './Fields';

/** Counts are an explicit preview scenario, never saved in the published JSON.
 * Admin cannot know a shopper's address-specific inventory. Unknown counts must
 * not be mistaken for zero while the catalogue is loading. */
export function PremiumLayoutPreview({ document, tab }: { document: HomeContentDocument; tab: HomeContentKey }) {
  const [choice, setChoice] = useState<FreshChoice>('everyday');
  const [counts, setCounts] = useState<Record<string, number | undefined>>({});
  const sections = document.sections.filter(s => s.kind !== 'footer' && (tab !== 'fresh' || [choice, 'both'].includes(freshSectionPlacement(s, document.sections))));
  const resolved = resolveSectionStyles(sections, counts);
  return <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
    <h3 className="font-bold text-slate-900">Customer layout preview</h3>
    <p className="text-xs text-slate-600">Enter product counts for a delivery area to preview the same layout rules as the app. Blank means unknown; these counts are never published. The customer uses actual nearby stock.</p>
    {tab === 'fresh' && <select aria-label="Preview Fresh choice" className={inputClass} value={choice} onChange={e => setChoice(e.target.value as FreshChoice)}>
      {FRESH_CHOICES.map(key => <option key={key} value={key}>{freshTabTitle(document.freshTabs, key)}</option>)}
    </select>}
    <div className="grid gap-2 sm:grid-cols-2">{sections.filter(s => s.kind === 'products').map(s => <Field key={s.id} label={s.title || s.id}>
      <input aria-label={`Preview product count for ${s.title}`} className={inputClass} type="number" min={0} max={10000} value={counts[s.id] ?? ''}
        onChange={e => setCounts(previous => ({ ...previous, [s.id]: e.target.value === '' ? undefined : Math.max(0, Math.floor(Number(e.target.value))) }))} />
    </Field>)}</div>
    {resolved.map(item => {
      const theme = item.style === 'band' && item.section.bandTheme ? BAND_THEMES[item.section.bandTheme] : undefined;
      if (item.gridGroup && item.gridGroup !== item.section.id) return null;
      return <div key={item.section.id} className="overflow-hidden rounded-xl border border-slate-200 p-4" style={{ background: theme ? `linear-gradient(${theme.top},${theme.bottom})` : item.style === 'band' ? item.section.backgroundColor || '#FBE0C2' : '#FFFFFF', color: theme?.title || '#101C10' }}>
        <p className="text-lg font-bold">{item.section.title}</p><p className="text-sm" style={{ color: theme?.sub }}>{item.section.subtitle}</p>
        {item.style === 'band' && item.section.bandTheme && <p className="mt-1 text-xs">{BAND_THEME_NAMES[item.section.bandTheme]}</p>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {item.style === 'band' && item.section.imageUrl && <img alt="Band artwork preview" src={item.section.imageUrl} className="ml-auto max-h-24 w-2/5 object-contain" />}
        {item.reason && <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">Shown as plain: {item.reason}</p>}
        {item.gridGroup && <p className="mt-2 text-xs">One combined 2-column grid</p>}
        <div aria-hidden="true" className={`mt-3 grid gap-2 ${item.gridGroup ? 'grid-cols-2' : 'grid-cols-3'}`}>{Array.from({length: item.gridGroup ? Math.min(7,resolved.reduce((n,r) => n+(r.count ?? 0),0)) : Math.min(3,item.count ?? 3)},(_,index) => <div key={index} className="h-20 rounded-2xl border border-slate-200 bg-white" />)}</div>
        {item.showViewAll && <div className="mt-3 rounded-full p-2 text-center text-sm font-bold" style={{ background: theme?.accent || '#F3F4F6', color:'#101C10' }}>View all {item.count}</div>}
      </div>;
    })}
  </div>;
}
