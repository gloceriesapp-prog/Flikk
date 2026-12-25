'use client';

import { useEffect, useState } from 'react';
import { TAB_HEADER_MAX_COLOURS, needsDarkText } from '../../../../../packages/home-content/tabHeaderColors.js';

interface Tab { id: string; name: string; active: boolean; colours: string[] }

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
        setTabs(body.tabs);
        setRevision(body.updatedAt);
      })
      .catch((error: Error) => setMessage(error.message || 'Could not load the categories.'));
  }, []);

  const change = (id: string, colours: string[]) => {
    setMessage('');
    setTabs((list) => list?.map((tab) => (tab.id === id ? { ...tab, colours } : tab)) ?? null);
  };

  const save = async () => {
    if (!tabs) return;
    setSaving(true);
    const response = await fetch('/api/category-header-colors', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...(revision ? { 'X-Content-Revision': revision } : {}) },
      body: JSON.stringify({ colours: Object.fromEntries(tabs.map((tab) => [tab.id, tab.colours])) }),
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
          One colour is solid. Two or three blend from top to bottom. A category with no colour keeps the app’s own.
          Header text turns white on dark colours and dark on light ones.
        </p>
      </div>
      {tabs?.map((tab) => (
        <div key={tab.id} className="flex flex-wrap items-center gap-4 rounded-lg border p-4">
          <div
            className="flex h-16 w-40 items-center justify-center rounded-md text-sm font-semibold"
            style={{
              background: tab.colours.length ? `linear-gradient(${tab.colours[0]}, ${tab.colours.join(', ')})` : '#F1F3F6',
              color: tab.colours[0] && !needsDarkText(tab.colours[0]) ? '#FFFFFF' : '#101C10',
            }}
          >
            {tab.name}
          </div>
          {!tab.active && <span className="text-xs text-gray-400">Hidden tab</span>}
          {tab.colours.map((colour, index) => (
            <span key={index} className="flex items-center gap-1">
              <input
                type="color"
                aria-label={`${tab.name} colour ${index + 1}`}
                value={colour}
                onChange={(event) => change(tab.id, tab.colours.map((old, i) => (i === index ? event.target.value.toUpperCase() : old)))}
              />
              <code className="text-xs">{colour}</code>
              <button type="button" className="px-1 text-gray-400" aria-label={`Remove ${tab.name} colour ${index + 1}`} onClick={() => change(tab.id, tab.colours.filter((_, i) => i !== index))}>
                ×
              </button>
            </span>
          ))}
          {tab.colours.length < TAB_HEADER_MAX_COLOURS && (
            <button type="button" className="rounded-md border px-3 py-1 text-sm" onClick={() => change(tab.id, [...tab.colours, tab.colours.at(-1) ?? '#0E3C02'])}>
              Add colour
            </button>
          )}
        </div>
      ))}
      <div className="flex items-center gap-3">
        <button type="button" disabled={!tabs || saving} onClick={() => void save()} className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {saving ? 'Saving…' : 'Save'}
        </button>
        {message && <p role="status" className="text-sm">{message}</p>}
      </div>
    </div>
  );
}
