'use client';

// Add JSON: paste one product's JSON, press Proceed, and the Add product form
// fills in. Nothing is saved until Add is pressed, and it waits for approval.

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { pasteProduct, type PastedProduct } from '../../lib/productJson';

const BUTTON = 'rounded-full border border-border px-4 py-2 text-sm font-medium text-ink disabled:opacity-40';
const EXAMPLE = `{
  "name": "",
  "name_kn": "",
  "local_name": "",
  "category": "",
  "sub_category": "",
  "description": "",
  "ingredients": "",
  "veg": true,
  "photos": ["1.jpg", "2.jpg"],
  "sizes": [{ "unit": "kg", "quantity": 1, "mrp": null, "stock": 7 }]
}`;

export function PasteJsonBox({ notes, onFill }: { notes: string[]; onFill: (product: PastedProduct) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function close() { setText(''); setError(''); setOpen(false); }
  async function proceed() {
    setBusy(true); setError('');
    try {
      await onFill(pasteProduct(text));
      close();
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not read that.'); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <button type="button" className={BUTTON} onClick={() => setOpen(true)}>Add JSON</button>
      {notes.length > 0 && <ul role="status" className="mt-2 list-disc pl-4 text-xs font-medium text-amber-700">
        {notes.map((note) => <li key={note}>{note}</li>)}
      </ul>}
      {open && createPortal(
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
          <div role="dialog" aria-modal="true" aria-label="Add JSON" className="card flex max-h-[90vh] w-full max-w-lg flex-col gap-3 overflow-y-auto bg-card p-6">
            <h3 className="text-lg font-semibold text-ink">Add JSON</h3>
            <textarea aria-label="Product JSON" autoFocus rows={14} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE}
              className="w-full rounded-lg border border-border bg-card px-3 py-2 font-mono text-xs text-ink" />
            {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={BUTTON} onClick={close}>Cancel</button>
              <button type="button" disabled={!text.trim() || busy} onClick={() => void proceed()}
                className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white disabled:opacity-40">Proceed</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
