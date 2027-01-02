'use client';

// Paste the products' JSON and press Proceed: the rows fill in, then the photos
// are chosen as usual.
import { useState } from 'react';

export function AddJson({ disabled, example, onProceed }: { disabled: boolean; example: string; onProceed: (text: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  function close() { setText(''); setError(''); setOpen(false); }
  function proceed() {
    try { onProceed(text); close(); } catch (e) { setError(e instanceof Error ? e.message : 'Could not read that.'); }
  }

  return (
    <>
      <button type="button" disabled={disabled} onClick={() => setOpen(true)} className="h-10 rounded-lg bg-fg px-4 text-sm font-semibold text-black disabled:opacity-30">Add JSON</button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
          <div role="dialog" aria-modal="true" aria-label="Add JSON" className="flex max-h-[90vh] w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-xl border border-line bg-surface p-4">
            <h2 className="text-lg font-semibold">Add JSON</h2>
            <textarea aria-label="Products JSON" autoFocus rows={18} value={text} onChange={(e) => setText(e.target.value)} placeholder={example}
              className="w-full rounded-lg border border-line bg-surface px-3 py-2 font-mono text-xs" />
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={close} className="h-10 rounded-lg border border-line px-3 text-sm">Cancel</button>
              <button type="button" disabled={!text.trim()} onClick={proceed} className="h-10 rounded-lg bg-fg px-4 text-sm font-semibold text-black disabled:opacity-30">Proceed</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
