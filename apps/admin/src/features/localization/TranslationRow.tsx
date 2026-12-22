'use client';
import { useState } from 'react';
import type { Entity, Locale } from '../../../../../packages/localization/config.cjs';
export interface SourceRow {
  id: string;
  source: Record<string, string>;
  stale: boolean;
  bundled?: Record<string, string>;
  saved?: {
    source: Record<string, string>;
    translated: Record<string, string>;
    revision: number;
    status: string;
    native_reviewed: boolean;
    synonyms?: string[];
  } | null;
}
export function TranslationRow({
  row,
  entity,
  locale,
  onSaved,
}: {
  row: SourceRow;
  entity: Entity;
  locale: Exclude<Locale, 'en'>;
  onSaved: () => void;
}) {
  const [text, setText] = useState(
    row.saved?.translated ??
      row.bundled ??
      Object.fromEntries(Object.keys(row.source).map((key) => [key, ''])),
  );
  const [reviewed, setReviewed] = useState(!row.stale && row.saved?.native_reviewed === true);
  const [synonyms, setSynonyms] = useState((row.saved?.synonyms ?? []).join(', '));
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function save(status: 'draft' | 'published') {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/localization', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          records: [
            {
              entity,
              entityId: row.id,
              locale,
              source: row.source,
              text: Object.fromEntries(Object.entries(text).filter(([, value]) => value.trim())),
              status,
              nativeReviewed: reviewed,
              expectedRevision: row.saved?.revision ?? 0,
              synonyms: synonyms
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            },
          ],
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="space-y-3 rounded-2xl border border-border bg-white p-4">
      <div className="flex flex-wrap justify-between gap-2">
        <code className="text-xs text-muted">{row.id}</code>
        <span className="text-xs font-semibold">
          {row.stale
            ? 'English source changed'
            : (row.saved?.status ??
              (row.bundled
                ? locale === 'tcy'
                  ? 'AI draft - native review required'
                  : 'Bundled translation - review available'
                : 'English fallback'))}
        </span>
      </div>
      {Object.entries(row.source).map(([field, source]) => (
        <label key={field} className="block space-y-1">
          <span className="text-xs font-semibold text-muted">{field}</span>
          <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-sm">
            {source || '(blank)'}
          </p>
          <textarea
            aria-label={`Translation for ${field} ${row.id}`}
            value={text[field] ?? ''}
            onChange={(e) => {
              setText({ ...text, [field]: e.target.value });
              setReviewed(false);
            }}
            maxLength={10000}
            rows={source.length > 150 ? 4 : 2}
            className="w-full rounded-lg border border-border px-3 py-2 text-sm"
            placeholder="Translated text; leave blank for English fallback"
          />
        </label>
      ))}
      {entity === 'product' && (
        <label className="block text-sm text-muted">
          Regional search terms, separated by commas
          <input
            value={synonyms}
            onChange={(e) => {
              setSynonyms(e.target.value);
              setReviewed(false);
            }}
            className="mt-1 w-full rounded-lg border border-border px-3 py-2"
            placeholder="Bangude, ಬಂಗುಡೆ"
          />
        </label>
      )}
      {locale === 'tcy' && (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={reviewed}
            onChange={(e) => setReviewed(e.target.checked)}
          />
          <span>
            A native Tulu speaker has verified this exact wording. Editing the translation clears
            this confirmation.
          </span>
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void save('draft')}
          className="rounded-xl border border-border px-3 py-2 text-sm disabled:opacity-40"
        >
          Save draft
        </button>
        <button
          type="button"
          disabled={busy || (locale === 'tcy' && !reviewed)}
          onClick={() => void save('published')}
          className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Publish reviewed translation
        </button>
      </div>
    </article>
  );
}
