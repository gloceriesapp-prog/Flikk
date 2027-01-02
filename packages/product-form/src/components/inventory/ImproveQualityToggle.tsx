'use client';

import { useEffect, useState } from 'react';
import { improvePhotos } from '../../lib/improvePhotos';

// Off by default. Shown only where the app has the /api/upload/improve route.
export function useImproveQuality(enabled: boolean) {
  const [available, setAvailable] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void fetch('/api/upload/improve').then((response) => { if (live) setAvailable(response.ok); }).catch(() => {});
    return () => { live = false; };
  }, [enabled]);

  const shown = enabled && available;
  async function improve(files: File[]) {
    setNote(null);
    if (!shown || !checked) return files;
    setBusy(true);
    try {
      const result = await improvePhotos(files);
      setNote(result.note);
      return result.files;
    } finally {
      setBusy(false);
    }
  }

  const toggle = shown ? (
    <div>
      <label className="flex items-center gap-1.5 text-xs text-ink">
        <input type="checkbox" checked={checked} disabled={busy} onChange={(event) => setChecked(event.target.checked)} />
        Improve quality
      </label>
      {busy && <p role="status" className="text-[10px] text-muted">Improving quality…</p>}
      {note && !busy && <p role="status" className="text-[10px] text-muted">{note}</p>}
    </div>
  ) : null;

  return { improve, toggle };
}
