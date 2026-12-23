'use client';

// Link + QR for one affiliate. The QR is drawn in the browser (no third-party
// QR service, so links never leave our servers). PNG for WhatsApp and print
// shops, SVG for sharp stickers at any size.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export const KIND_LABEL: Record<string, string> = { rider: 'Rider', promoter: 'Promoter', shop: 'Shop', other: 'Other' };

export const inr = (amount: number) =>
  `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })}`;

export const shortDate = (iso: string | null) => (iso
  ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
  : '—');

const OPTS = { errorCorrectionLevel: 'M' as const, margin: 2, color: { dark: '#101C10', light: '#FFFFFF' } };

function download(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
}

export function AffiliateShare({ link, qrLink, code, name, onCopied }: { link: string; qrLink: string; code: string; name: string; onCopied: (msg: string) => void }) {
  const [png, setPng] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    QRCode.toDataURL(qrLink, { ...OPTS, width: 1024 })
      .then((data) => { if (live) setPng(data); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [qrLink]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      onCopied('Link copied');
    } catch {
      onCopied(`Copy this link: ${link}`);
    }
  }

  async function downloadSvg() {
    const svg = await QRCode.toString(qrLink, { ...OPTS, type: 'svg' });
    const href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    download(href, `gloceries-${code}.svg`);
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  const share = encodeURIComponent(`Order groceries, veg, fish & chicken from local shops on Gloceries: ${link}`);
  const btn = 'h-10 rounded-lg border border-line px-3 text-sm disabled:opacity-30';
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 rounded-lg border border-line bg-surface py-1 pl-3 pr-1">
        <span className="min-w-0 flex-1 truncate font-mono text-sm">{link}</span>
        <button type="button" onClick={copy} aria-label={`Copy link for ${name}`} className="h-9 rounded-md bg-fg px-3 text-sm font-semibold text-black">Copy</button>
      </div>
      <a href={`https://wa.me/?text=${share}`} target="_blank" rel="noopener noreferrer" className={`${btn} flex items-center justify-center`}>Share on WhatsApp</a>
      {failed ? <p className="text-sm text-danger">Could not draw the QR code.</p> : (
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-xl bg-white p-3">
            {png
              // eslint-disable-next-line @next/next/no-img-element -- local data: URL, nothing to optimise
              ? <img src={png} alt={`QR code for ${name}`} width={180} height={180} />
              : <div className="h-[180px] w-[180px] animate-pulse rounded-lg bg-neutral-200" />}
          </div>
          <p className="font-mono text-xs text-muted">{code} · QR visits are counted separately</p>
          <div className="flex gap-2">
            <button type="button" className={btn} disabled={!png} onClick={() => png && download(png, `gloceries-${code}.png`)}>Download PNG</button>
            <button type="button" className={btn} onClick={downloadSvg}>Download SVG</button>
          </div>
        </div>
      )}
    </div>
  );
}
