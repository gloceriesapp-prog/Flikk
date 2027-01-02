'use client';

import { useEffect, useState } from 'react';
import { needsDarkText, toHex, type TabHeaderSky, type TabHeaderText } from '../../../../../packages/home-content/tabHeaderColors.js';

interface Tab { id: string; name: string; active: boolean; colours: string[]; text: TabHeaderText; sky: TabHeaderSky | 'none' }

const MODES = [{ count: 0, label: 'App default' }, { count: 1, label: 'One colour' }, { count: 3, label: 'Three colours' }];
const PLACES = ['Top', 'Middle', 'Bottom'];
const START = '#0E3C02';
const SKIES = [{ value: 'none', label: 'None' }, { value: 'day', label: 'Day sky (sun and clouds)' }, { value: 'night', label: 'Night sky (snow)' }] as const;
// A small moving copy of what the phone draws.
const SKY_BACKGROUND = { day: 'linear-gradient(180deg, #7DD3E8, #BDE8F5 55%, #FFFFFF)', night: 'linear-gradient(180deg, #101B32, #254568 38%, #7CA8C7 66%, #FFFFFF 88%)' };
function SkyArt({ sky }: { sky: TabHeaderSky }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 overflow-hidden">
      <style>{'@keyframes sky-fall{from{transform:translateY(-48px)}to{transform:translateY(48px)}}@keyframes sky-drift{from{transform:translateX(0)}to{transform:translateX(24px)}}'}</style>
      {sky === 'night' ? [12, 34, 55, 76, 103, 128, 146].map((left, i) => (
        <span key={left} className="absolute h-1 w-1 rounded-full bg-white/80" style={{ left, top: (i * 29) % 60, animation: `sky-fall ${4 + (i % 3)}s linear infinite` }} />
      )) : (
        <>
          <span className="absolute -left-4 -top-4 h-20 w-20 rounded-full" style={{ background: 'radial-gradient(#FFFDF0, transparent 70%)' }} />
          <span className="absolute left-16 top-8 h-5 w-16 rounded-full bg-white/70 blur-sm" style={{ animation: 'sky-drift 6s ease-in-out infinite alternate' }} />
          <span className="absolute left-2 top-14 h-6 w-20 rounded-full bg-white/60 blur-sm" style={{ animation: 'sky-drift 9s ease-in-out infinite alternate' }} />
        </>
      )}
    </span>
  );
}
const TEXTS: { value: TabHeaderText; label: string }[] = [{ value: 'black', label: 'Black' }, { value: 'white', label: 'White' }, { value: 'auto', label: 'Automatic' }];

// Typed codes are kept as written until they are read as colours.
const problemWith = (colours: string[]) => {
  const hex = colours.map(toHex);
  if (hex.includes('')) return 'Enter each colour as a code like #E82626.';
  if (new Set(hex.map(needsDarkText)).size > 1) return 'Use all dark or all light colours, so the header text stays readable.';
  return '';
};

export function CategoryHeaderColorsManager() {
  const [tabs, setTabs] = useState<Tab[] | null>(null);
  const [revision, setRevision] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch('/api/category-header-colors', { cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        // Two saved colours look the same as three with the second repeated.
        setTabs((body.tabs as Tab[]).map((tab) => (tab.colours.length === 2 ? { ...tab, colours: [...tab.colours, tab.colours[1]] } : tab)));
        setRevision(body.updatedAt);
      })
      .catch((error: Error) => setMessage(error.message || 'Could not load the categories.'));
  }, []);

  const change = (id: string, colours: string[]) => {
    setMessage('');
    setTabs((list) => list?.map((tab) => (tab.id === id ? { ...tab, colours } : tab)) ?? null);
  };

  const setMode = (tab: Tab, count: number) => {
    const first = tab.colours[0] ?? START;
    change(tab.id, count === 0 ? [] : count === 1 ? [first] : [first, tab.colours[1] ?? first, tab.colours[2] ?? tab.colours[1] ?? first]);
  };

  const invalid = !!tabs?.some((tab) => problemWith(tab.colours));

  const save = async () => {
    if (!tabs || invalid) return;
    setSaving(true);
    const response = await fetch('/api/category-header-colors', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...(revision ? { 'X-Content-Revision': revision } : {}) },
      body: JSON.stringify({ colours: Object.fromEntries(tabs.map((tab) => [tab.id, tab.colours.map(toHex)])), text: Object.fromEntries(tabs.map((tab) => [tab.id, tab.text])), sky: Object.fromEntries(tabs.map((tab) => [tab.id, tab.sky])) }),
    }).catch(() => null);
    const body = response ? await response.json().catch(() => ({})) : {};
    if (response?.ok) setRevision(body.updatedAt);
    setMessage(response?.ok ? 'Saved. The app shows it on its next refresh.' : body.error || 'Could not save the colours.');
    setSaving(false);
  };

  return (
    <div className="max-w-3xl space-y-4 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Category header colours</h1>
        <p className="text-sm text-gray-500">
          One colour paints the whole header. Three blend smoothly: Top at the phone’s status bar, Middle where the
          search bar starts, Bottom under the category tabs. Pick a colour or type its code.
        </p>
      </div>
      {tabs?.map((tab) => {
        const hex = tab.colours.map(toHex);
        const [top, middle = top, bottom = middle] = hex.map((colour) => colour || '#F1F3F6');
        const automatic = hex[0] && !needsDarkText(hex[0]) ? '#FFFFFF' : '#101C10';
        const text = tab.sky === 'night' ? '#FFFFFF' : tab.sky === 'day' ? '#101C10' : tab.text === 'white' ? '#FFFFFF' : tab.text === 'black' ? '#101C10' : automatic;
        const hardToRead = tab.sky === 'none' && !!hex[0] && tab.text !== 'auto' && text !== automatic;
        const problem = problemWith(tab.colours);
        return (
          <div key={tab.id} className="flex flex-wrap items-start gap-5 rounded-lg border p-4">
            {/* The phone's header in small: status bar, delivery line, search, tabs. */}
            <div
              aria-hidden
              data-testid={`preview-${tab.id}`}
              className="relative flex h-40 w-40 shrink-0 flex-col justify-between overflow-hidden rounded-xl p-2"
              style={{ background: tab.sky !== 'none' ? SKY_BACKGROUND[tab.sky] : top ? `linear-gradient(180deg, ${top} 8%, ${middle} 50%, ${bottom} 100%)` : '#F1F3F6', color: text }}
            >
              {tab.sky !== 'none' && <SkyArt sky={tab.sky} />}
              <span className="relative pt-3 text-xs font-semibold">25 mins away</span>
              <span className="relative rounded-lg bg-white px-2 py-1.5 text-[11px] text-gray-400">Search</span>
              <span className="relative self-start rounded-md bg-white/30 px-3 py-2 text-[11px] font-semibold">{tab.name}</span>
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <p className="text-sm font-semibold">
                {tab.name}
                {!tab.active && <span className="ml-2 text-xs font-normal text-gray-400">Hidden tab</span>}
              </p>
              <div role="radiogroup" aria-label={`${tab.name} header`} className="flex flex-wrap gap-2">
                {MODES.map((mode) => (
                  <button key={mode.count} type="button" role="radio" aria-checked={tab.colours.length === mode.count}
                    onClick={() => setMode(tab, mode.count)}
                    className={`rounded-full border px-3 py-1 text-sm ${tab.colours.length === mode.count ? 'border-black bg-black text-white' : ''}`}>
                    {mode.label}
                  </button>
                ))}
              </div>
              {tab.colours.map((colour, index) => {
                const label = tab.colours.length === 1 ? 'Colour' : PLACES[index];
                const set = (value: string) => change(tab.id, tab.colours.map((old, i) => (i === index ? value : old)));
                return (
                  <div key={index} className="flex items-center gap-2">
                    <span className="w-14 text-xs text-gray-500">{label}</span>
                    <input type="color" aria-label={`${tab.name} ${label} picker`} className="h-9 w-12 shrink-0"
                      value={(hex[index] || '#000000').toLowerCase()} onChange={(event) => set(event.target.value.toUpperCase())} />
                    <input aria-label={`${tab.name} ${label} code`} value={colour} maxLength={7} spellCheck={false} placeholder="#E82626"
                      aria-invalid={!hex[index]} onChange={(event) => set(event.target.value)}
                      onBlur={() => hex[index] && set(hex[index])}
                      className={`w-28 rounded-md border px-2 py-1.5 font-mono text-sm uppercase ${hex[index] ? '' : 'border-red-500'}`} />
                  </div>
                );
              })}
              <label className="flex items-center gap-2 text-xs text-gray-500">Header effect
                <select aria-label={`${tab.name} header effect`} className="rounded-md border px-2 py-1.5 text-sm text-black" value={tab.sky}
                  onChange={(event) => { setMessage(''); setTabs((list) => list?.map((item) => (item.id === tab.id ? { ...item, sky: event.target.value as Tab['sky'] } : item)) ?? null); }}>
                  {SKIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              {tab.sky !== 'none' && <p className="text-xs text-gray-500">The sky replaces this category’s colours. Day uses black text, night uses white.</p>}
              <label className="flex items-center gap-2 text-xs text-gray-500">Text and icons
                <select aria-label={`${tab.name} text colour`} className="rounded-md border px-2 py-1.5 text-sm text-black" value={tab.text}
                  onChange={(event) => { setMessage(''); setTabs((list) => list?.map((item) => (item.id === tab.id ? { ...item, text: event.target.value as TabHeaderText } : item)) ?? null); }}>
                  {TEXTS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </label>
              {hardToRead && <p className="text-xs text-amber-700">This text colour may be hard to read on this header.</p>}
              {problem && <p role="alert" className="text-xs text-red-600">{problem}</p>}
            </div>
          </div>
        );
      })}
      <div className="sticky bottom-0 flex items-center gap-3 bg-white py-3">
        <button type="button" disabled={!tabs || saving || invalid} onClick={() => void save()} className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {saving ? 'Saving…' : 'Save'}
        </button>
        {message && <p role="status" className="text-sm">{message}</p>}
      </div>
    </div>
  );
}
