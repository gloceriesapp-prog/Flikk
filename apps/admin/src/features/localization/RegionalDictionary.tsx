'use client';
import { useEffect, useState } from 'react';
import { LOCALES } from '../../../../../packages/localization/config.cjs';
interface Row {
  term: string;
  canonical: string;
  locale: string;
}
export function RegionalDictionary() {
  const [rows, setRows] = useState<Row[]>([]),
    [term, setTerm] = useState(''),
    [canonical, setCanonical] = useState(''),
    [locale, setLocale] = useState('kn'),
    [reviewed, setReviewed] = useState(false),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false);
  async function load() {
    const response = await fetch('/api/localization/dictionary', { cache: 'no-store' });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error);
    setRows(body.rows);
  }
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/localization/dictionary', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        if (!controller.signal.aborted) setRows(body.rows);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setMessage(error.message);
      });
    return () => controller.abort();
  }, []);
  async function save() {
    setBusy(true);
    setMessage('');
    try {
      const response = await fetch('/api/localization/dictionary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ term, canonical, locale, nativeReviewed: reviewed }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      await load();
      setTerm('');
      setCanonical('');
      setReviewed(false);
      setMessage('Search term saved.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-white p-5">
      <h2 className="text-lg font-semibold">Regional search dictionary</h2>
      <p className="text-sm text-muted">
        Match local spellings to the English catalogue, regardless of the selected app language.
        Product-specific names and aliases belong in the product translation editor.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <input
          aria-label="Regional search term"
          placeholder="Bangude / ಬಂಗುಡೆ"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="rounded-xl border border-border px-3 py-2"
        />
        <input
          aria-label="English search equivalent"
          placeholder="Mackerel"
          value={canonical}
          onChange={(e) => setCanonical(e.target.value)}
          className="rounded-xl border border-border px-3 py-2"
        />
        <select
          aria-label="Dictionary language"
          value={locale}
          onChange={(e) => {
            setLocale(e.target.value);
            setReviewed(false);
          }}
          className="rounded-xl border border-border px-3 py-2"
        >
          {LOCALES.map((row) => (
            <option key={row.code} value={row.code}>
              {row.name} · {row.nativeName}
            </option>
          ))}
        </select>
      </div>
      {locale === 'tcy' && (
        <label className="flex gap-2 text-sm">
          <input
            type="checkbox"
            checked={reviewed}
            onChange={(e) => setReviewed(e.target.checked)}
          />
          Native Tulu wording verified
        </label>
      )}
      <button
        type="button"
        disabled={busy || !term.trim() || !canonical.trim() || (locale === 'tcy' && !reviewed)}
        onClick={() => void save()}
        className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
      >
        Save search term
      </button>
      {message && (
        <p role="status" className="text-sm text-muted">
          {message}
        </p>
      )}
      <table className="w-full text-left text-sm">
        <thead>
          <tr>
            <th className="py-2">Local term</th>
            <th>English equivalent</th>
            <th>Language</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.term} className="border-t border-border">
              <td className="py-2">{row.term}</td>
              <td>{row.canonical}</td>
              <td>{row.locale}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
