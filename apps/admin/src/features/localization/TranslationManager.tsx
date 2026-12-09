'use client';
import { useEffect, useRef, useState } from 'react';
import {
  LOCALES,
  validateTranslation,
  type Entity,
  type Locale,
  type TranslationInput,
} from '../../../../../packages/localization/config.cjs';
import { TranslationRow, type SourceRow } from './TranslationRow';
import { RegionalDictionary } from './RegionalDictionary';
const ENTITIES: Entity[] = [
  'ui',
  'product',
  'category',
  'section',
  'home_content',
  'product_option',
  'notification',
  'store',
  'home_tab',
];
export function TranslationManager() {
  const [entity, setEntity] = useState<Entity>('ui'),
    [locale, setLocale] = useState<Exclude<Locale, 'en'>>('kn'),
    [rows, setRows] = useState<SourceRow[]>([]),
    [after, setAfter] = useState<string | null>(null),
    [query, setQuery] = useState(''),
    [debouncedQuery, setDebouncedQuery] = useState(''),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [reload, setReload] = useState(0),
    [pendingMigration, setPendingMigration] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const scope = useRef(0);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(timer);
  }, [query]);
  const params = (cursor?: string) =>
    new URLSearchParams({
      entity,
      locale,
      ...(debouncedQuery.trim() ? { q: debouncedQuery.trim() } : {}),
      ...(cursor ? { after: cursor } : {}),
    });
  useEffect(() => {
    const controller = new AbortController();
    scope.current++;
    // State changes belong to the scheduled request, not the render/effect setup.
    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        setRows([]);
        setAfter(null);
        setBusy(true);
        setMessage('');
      }
    });
    const url = new URLSearchParams({
      entity,
      locale,
      ...(debouncedQuery.trim() ? { q: debouncedQuery.trim() } : {}),
    });
    void fetch(`/api/localization?${url}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        if (!controller.signal.aborted) {
          setRows(body.rows);
          setAfter(body.nextCursor);
          setPendingMigration(body.pendingMigration === true);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setMessage(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [entity, locale, debouncedQuery, reload]);
  async function more() {
    if (!after || busy) return;
    const current = scope.current;
    setBusy(true);
    try {
      const response = await fetch(`/api/localization?${params(after)}`, { cache: 'no-store' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      if (scope.current === current) {
        setRows(body.rows);
        setAfter(body.nextCursor);
        setPendingMigration(body.pendingMigration === true);
      }
    } catch (error) {
      if (scope.current === current)
        setMessage(error instanceof Error ? error.message : 'Could not load.');
    } finally {
      if (scope.current === current) setBusy(false);
    }
  }
  async function download() {
    setBusy(true);
    setMessage('');
    try {
      const records: unknown[] = [];
      let cursor: string | null = null;
      do {
        const response: Response = await fetch(`/api/localization?${params(cursor ?? undefined)}`, {
          cache: 'no-store',
        });
        const page: { rows: SourceRow[]; nextCursor: string | null; error?: string } =
          await response.json();
        if (!response.ok) throw new Error(page.error);
        records.push(
          ...page.rows.map((row: SourceRow) => ({
            entity,
            entityId: row.id,
            locale,
            source: row.source,
            text:
              row.saved?.translated ??
              row.bundled ??
              Object.fromEntries(Object.keys(row.source).map((key) => [key, ''])),
            status: 'draft',
            nativeReviewed: false,
            expectedRevision: row.saved?.revision ?? 0,
            synonyms: row.saved?.synonyms ?? [],
          })),
        );
        cursor = page.nextCursor;
        setMessage(`Exporting ${records.length} sources…`);
        if (records.length > 20000)
          throw new Error('Narrow the source filter to export at most 20,000 rows.');
      } while (cursor);
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              {
                schemaVersion: 1,
                guidance:
                  'Translate text only. Preserve placeholders and brand names. Do not claim native review. Tulu drafts require a native speaker before publication.',
                records,
              },
              null,
              2,
            ),
          ],
          { type: 'application/json' },
        ),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `gloceries-${entity}-${locale}.json`;
      a.click();
      URL.revokeObjectURL(url);

      setMessage(`Exported ${records.length} sources as drafts. Review before publishing.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not export.');
    } finally {
      setBusy(false);
    }
  }
  async function importFile(selected: File) {
    setBusy(true);
    setMessage('');
    try {
      if (selected.size > 20000000) throw new Error('Import a file smaller than 20 MB.');
      const body = JSON.parse(await selected.text());
      const source = Array.isArray(body) ? body : body.records;
      if (!Array.isArray(source) || source.length < 1 || source.length > 20000)
        throw new Error('Import at most 20,000 records.');
      const records: TranslationInput[] = source.map(validateTranslation);
      let completed = 0;
      for (let i = 0; i < records.length;) {
        const batch: TranslationInput[] = [];
        let bytes = 20;
        while (i < records.length && batch.length < 200) {
          const size = new TextEncoder().encode(JSON.stringify(records[i])).length;
          if (size > 1500000) throw new Error('One record is too large.');
          if (batch.length && bytes + size > 1500000) break;
          batch.push(records[i++]);
          bytes += size;
        }
        const response = await fetch('/api/localization', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ records: batch }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(`Saved ${completed} records. ${result.error}`);
        completed += batch.length;
        setMessage(`Imported ${completed} of ${records.length} records.`);
      }
      setReload((n) => n + 1);
      setMessage(`Imported ${completed} records. Drafts are not shown to customers.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not import translations.');
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Translations</h1>
        <p className="mt-2 text-sm text-muted">
          English is the fallback. Translate text only; prices, stock and product identities remain
          unchanged. Generate drafts with your chosen AI tool, then review and publish here.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <select
          aria-label="Translation language"
          disabled={busy}
          value={locale}
          onChange={(e) => setLocale(e.target.value as Exclude<Locale, 'en'>)}
          className="rounded-xl border border-border bg-white px-3 py-2"
        >
          {LOCALES.filter((row) => row.code !== 'en').map((row) => (
            <option key={row.code} value={row.code}>
              {row.name} · {row.nativeName}
            </option>
          ))}
        </select>
        <select
          aria-label="Translation content type"
          disabled={busy}
          value={entity}
          onChange={(e) => setEntity(e.target.value as Entity)}
          className="rounded-xl border border-border bg-white px-3 py-2"
        >
          {ENTITIES.map((kind) => (
            <option key={kind}>{kind}</option>
          ))}
        </select>
        <input
          aria-label="Search English source"
          placeholder="Search English source…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-48 flex-1 rounded-xl border border-border px-3 py-2"
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy || !rows.length}
          onClick={() => void download()}
          className="rounded-xl border border-border px-4 py-2 text-sm disabled:opacity-40"
        >
          Export all matching sources / drafts
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => file.current?.click()}
          className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          Import translated JSON
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const selected = e.target.files?.[0];
            if (selected) void importFile(selected);
          }}
        />
      </div>
      <p className="text-xs text-muted">
        Exports include every matching source. The editor shows one bounded page at a time. Imports
        are validated and saved in bounded batches. Publishing Tulu requires explicit native review;
        AI output is a draft.
      </p>
      {pendingMigration && (
        <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm">
          Sources and draft exports are ready. Saving reviewed translations needs the localization
          database migration (20261203120000_customer_localization.sql). No live migration has been
          applied from this page.
        </p>
      )}
      {message && (
        <p role="status" className="rounded-xl bg-slate-50 p-3 text-sm text-muted">
          {message}
        </p>
      )}
      {rows.map((row) => (
        <TranslationRow
          key={`${entity}:${locale}:${row.id}:${row.saved?.revision ?? 0}`}
          row={row}
          entity={entity}
          locale={locale}
          onSaved={() => setReload((n) => n + 1)}
        />
      ))}
      {after && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void more()}
          className="rounded-xl border border-border px-4 py-2 text-sm"
        >
          {busy ? 'Loading…' : 'Next page'}
        </button>
      )}
      <RegionalDictionary />
    </div>
  );
}
