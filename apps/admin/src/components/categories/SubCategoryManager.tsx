'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchSubCategories, type SubCategory } from '@/lib/supabase/subcategories';
import { SubCategoryEditorRow } from './SubCategoryEditorRow';

interface Props {
  categoryId: string;
  categoryName?: string;
  subCategories?: SubCategory[];
  onChange?: (rows: SubCategory[]) => void;
}

export function SubCategoryManager({ categoryId, categoryName, subCategories: supplied, onChange }: Props) {
  const [localRows, setLocalRows] = useState<SubCategory[]>([]);
  const [loading, setLoading] = useState(supplied === undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mutationLock = useRef(false);
  const rows = (supplied ?? localRows).filter(row=>row.name!==categoryName);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setLocalRows(await fetchSubCategories(categoryId)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load sub-categories.'); }
    finally { setLoading(false); }
  }, [categoryId]);

  useEffect(() => {
    if (supplied === undefined) void Promise.resolve().then(load);
  }, [load, supplied]);

  // Use the server response after saving, keeping existing IDs/product assignments.
  async function mutate(id: string | null, method: 'POST' | 'PATCH' | 'DELETE', body?: object) {
    if (mutationLock.current) return false;
    mutationLock.current = true;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/subcategories${id ? `/${id}` : ''}`, {
        method, headers: { 'Content-Type': 'application/json' },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not save sub-category.');
      const next = method === 'DELETE' ? rows.filter((row) => row.id !== id)
        : method === 'POST' ? [...rows, result as SubCategory]
        : rows.map((row) => row.id === id ? result as SubCategory : row);
      next.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      setLocalRows(next);
      onChange?.(next);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save sub-category.');
      return false;
    } finally {
      mutationLock.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-3" aria-label="Sub-categories">
      <div>
        <h3 className="text-sm font-semibold text-ink">Sub-categories <span className="text-muted">({rows.length})</span></h3>
        <p className="mt-1 text-xs text-muted">Product filing groups for inventory. Manage the app’s eight category pages and their sidebar images from Categories.</p>
      </div>
      {loading ? <p role="status" className="text-xs text-muted">Loading sub-categories…</p> : <>
        {rows.length === 0 && <p className="text-xs text-muted">No sub-categories yet.</p>}
        {rows.map((row) => <SubCategoryEditorRow key={`${row.id}:${row.name}:${row.imageUrl ?? ''}`}
          subCategory={row} disabled={busy}
          onSave={(name, imageUrl) => mutate(row.id, 'PATCH', { name, imageUrl: imageUrl || null })}
          onDelete={() => { if (window.confirm(`Remove ${row.name}? Products must be moved first.`)) void mutate(row.id, 'DELETE'); }} />)}
        <SubCategoryEditorRow disabled={busy} onSave={(name, imageUrl) => mutate(null, 'POST', {
          categoryId, name, imageUrl: imageUrl || null,
          sortOrder: rows.length ? Math.max(...rows.map((row) => row.sortOrder)) + 1 : 0,
        })} />
      </>}
      {busy && <p role="status" className="text-xs text-muted">Saving…</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-danger">
        {error} {supplied === undefined && <button type="button" onClick={load} className="underline">Reload</button>}
      </p>}
    </section>
  );
}
