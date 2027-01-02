'use client';

// Wave banner: one picture. The app shows it at the phone's full width with its
// own height. Live / Hidden and its place are on What's on Home.

import { useEffect, useState } from 'react';
import { WAVE_MIN_WIDTH, waveSizeError, type WaveBanner } from '../../../../../packages/home-content/waveBanner.js';
import { uploadSpotlightImage } from '../spotlight-cards/api';

export function WaveBannerManager() {
  const [banner, setBanner] = useState<WaveBanner | null>(null);
  const [savedUrl, setSavedUrl] = useState('');
  const [revision, setRevision] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  useEffect(() => {
    fetch('/api/wave-banner', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Could not load the banner.');
        const data = (await res.json()) as { banner: WaveBanner; updatedAt: string | null };
        setBanner(data.banner);
        setSavedUrl(data.banner.imageUrl);
        setRevision(data.updatedAt);
      })
      .catch((err: unknown) => setMessage({ text: err instanceof Error ? err.message : 'Could not load.', bad: true }));
  }, []);

  if (!banner) return <p className="p-6 text-sm text-muted">{message?.text ?? 'Loading…'}</p>;

  async function upload(file: File) {
    if (!banner) return;
    setBusy(true);
    setMessage(null);
    try {
      const picture = await createImageBitmap(file);
      const { width, height } = picture;
      picture.close();
      const problem = waveSizeError(width, height);
      if (problem) throw new Error(problem);
      setBanner({ ...banner, imageUrl: await uploadSpotlightImage(file), width, height });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : 'Upload failed.', bad: true });
    } finally {
      setBusy(false);
    }
  }

  async function save(next: WaveBanner, done: string) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/wave-banner', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-Content-Revision': revision ?? 'new' }, body: JSON.stringify(next),
      });
      const data = (await res.json().catch(() => ({}))) as { banner?: WaveBanner; updatedAt?: string; error?: string };
      if (!res.ok || !data.banner) throw new Error(data.error ?? 'Could not save.');
      setBanner(data.banner);
      setSavedUrl(data.banner.imageUrl);
      setRevision(data.updatedAt ?? null);
      setMessage({ text: done });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : 'Could not save.', bad: true });
    } finally {
      setBusy(false);
    }
  }

  // A new picture goes live on Save; re-saving keeps Hidden as What's on Home left it.
  const changed = banner.imageUrl !== savedUrl;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 pb-10">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Wave banner</h1>
        <p className="mt-1 text-sm text-muted">
          One picture on the customer Home screen, as wide as the phone and as tall as the picture.
          Use a JPG, PNG or WebP at least {WAVE_MIN_WIDTH} px wide (1080 px is best).
        </p>
      </div>

      {banner.imageUrl ? (
        <figure className="flex flex-col gap-1.5">
          {/* Plain img: shows the picture at its own shape, as the phone will. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={banner.imageUrl} alt="Wave banner preview" className="w-full max-w-[360px] self-center border border-border" />
          <figcaption className="text-center text-xs text-muted">
            {banner.width} × {banner.height} px · {changed ? 'not saved yet' : banner.enabled ? 'live on Home' : 'hidden'}
          </figcaption>
        </figure>
      ) : null}

      <label className="flex flex-col gap-1.5 rounded-2xl border border-dashed border-border bg-card p-4 text-sm font-medium text-ink">
        {banner.imageUrl ? 'Choose another picture' : 'Upload a picture'}
        <input type="file" accept="image/png,image/webp,image/jpeg" disabled={busy}
          onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file); }} />
      </label>

      {message ? <p role={message.bad ? 'alert' : 'status'} className={`text-sm ${message.bad ? 'text-red-600' : 'text-green-700'}`}>{message.text}</p> : null}

      <div className="flex gap-2">
        <button type="button" className="btn btn-primary" disabled={busy || !changed || !banner.imageUrl}
          onClick={() => void save({ ...banner, enabled: true }, 'Saved. The customer app updates within a minute.')}>
          {busy ? 'Working…' : 'Save'}
        </button>
        {savedUrl ? (
          <button type="button" className="btn btn-secondary" disabled={busy}
            onClick={() => void save({ ...banner, imageUrl: '', width: 0, height: 0, enabled: false }, 'Removed from Home.')}>
            Remove picture
          </button>
        ) : null}
      </div>
    </div>
  );
}
