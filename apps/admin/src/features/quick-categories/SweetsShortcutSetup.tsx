'use client';

import { useState } from 'react';
import type { HomeTab } from '@/lib/types';

// Persist only on an explicit Admin action. Once created, the standard
// tab editor owns image, visibility and order; the app prefers it over fallback.
export function SweetsShortcutSetup({
  sortOrder,
  onCreated,
}: {
  sortOrder: number;
  onCreated: (tab: HomeTab) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function create() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/home-tabs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Sweets',
          sortOrder,
          isActive: true,
          showInQuickCategories: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not set up Sweets.');
      await onCreated(data as HomeTab);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not set up Sweets.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      aria-labelledby="sweets-shortcut-title"
      className="rounded-2xl border border-border bg-canvas p-5"
    >
      <h2 id="sweets-shortcut-title" className="text-lg font-semibold text-ink">
        Sweets
      </h2>
      <p className="mt-2 text-sm text-muted">
        Sweets already has a built-in customer page. Set up its Admin category to upload its icon
        and banner and manage its display order using the existing editor.
      </p>
      <p className="mt-2 text-xs text-muted">
        This keeps the Sweets page and its current design. It does not create duplicate products.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void create()}
        className="mt-4 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
      >
        {busy ? 'Setting up…' : 'Set up Sweets category'}
      </button>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
