'use client';

import { useState } from 'react';
import type { Nutrition } from '../../lib/nutrition';
import { parseNutritionText } from '../../lib/nutritionPaste';

const BUTTON = 'rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-ink disabled:opacity-40';

// Paste a whole table and the editor's rows fill in; they stay editable.
export function NutritionPasteBox({ hasValues, onFill }: { hasValues: boolean; onFill: (next: Nutrition) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  // Read but waiting: the table already has numbers.
  const [pending, setPending] = useState<Nutrition | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);

  const fill = (next: Nutrition) => { onFill(next); setPending(null); setText(''); setOpen(false); };
  function read(source: string) {
    const result = parseNutritionText(source);
    setSkipped(result.nutrition ? result.skipped : ['No nutrition values were found in that text.', ...result.skipped]);
    if (!result.nutrition) { setPending(null); return; }
    if (hasValues) setPending(result.nutrition);
    else fill(result.nutrition);
  }

  return (
    <div className="mt-3">
      {!open && <button type="button" className={BUTTON} onClick={() => { setOpen(true); setSkipped([]); }}>Paste table</button>}
      {open && <div className="flex flex-col gap-2">
        <textarea aria-label="Paste nutrition table" autoFocus value={text} rows={5}
          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-ink"
          placeholder="Paste the table here (from ChatGPT, Excel or a website), or lines like: Protein 8 g"
          onChange={(e) => { setText(e.target.value); setPending(null); }}
          onPaste={(e) => {
            const pasted = e.clipboardData.getData('text/plain');
            if (!pasted.trim()) return;
            e.preventDefault();
            setText(pasted);
            read(pasted);
          }} />
        {pending ? <div className="flex flex-wrap items-center gap-2 text-xs text-ink">
          <span>Replace the table you already have?</span>
          <button type="button" className={BUTTON} onClick={() => fill(pending)}>Replace</button>
          <button type="button" className={BUTTON} onClick={() => { setPending(null); setText(''); setSkipped([]); setOpen(false); }}>Keep mine</button>
        </div> : <div className="flex gap-2">
          <button type="button" className={BUTTON} disabled={!text.trim()} onClick={() => read(text)}>Fill table</button>
          <button type="button" className={BUTTON} onClick={() => { setText(''); setSkipped([]); setOpen(false); }}>Cancel</button>
        </div>}
      </div>}
      {skipped.length > 0 && <ul role="alert" className="mt-2 list-disc pl-4 text-xs text-danger">
        {skipped.map((line, index) => <li key={index}>{line}</li>)}
      </ul>}
    </div>
  );
}
