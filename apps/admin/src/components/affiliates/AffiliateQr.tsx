'use client';

// QR for an affiliate link, rendered locally (no third-party QR service, so
// links never leave our servers). Download as PNG (WhatsApp, print shops) or
// SVG (sharp at any sticker size).
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from '@/components/icons';

const OPTS = { errorCorrectionLevel: 'M' as const, margin: 2, color: { dark: '#101C10', light: '#FFFFFF' } };

function download(href: string, filename: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  a.click();
}

export function AffiliateQr({ url, code, size = 200 }: { url: string; code: string; size?: number }) {
  const [png, setPng] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    QRCode.toDataURL(url, { ...OPTS, width: 1024 })
      .then((data) => { if (live) setPng(data); })
      .catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [url]);

  async function downloadSvg() {
    const svg = await QRCode.toString(url, { ...OPTS, type: 'svg' });
    const href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    download(href, `gloceries-${code}.svg`);
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  if (error) return <p className="text-sm text-danger">Could not draw the QR code.</p>;
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="rounded-2xl border border-border bg-white p-3" style={{ width: size + 24, height: size + 24 }}>
        {png ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local data: URL, nothing to optimise
          <img src={png} alt={`QR code for ${url}`} width={size} height={size} />
        ) : (
          <div className="h-full w-full animate-pulse rounded-xl bg-border/40" />
        )}
      </div>
      <p className="font-mono text-xs text-muted">{code}</p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-secondary" disabled={!png} onClick={() => png && download(png, `gloceries-${code}.png`)}>
          <Download size={16} /> PNG
        </button>
        <button type="button" className="btn btn-secondary" onClick={downloadSvg}>
          <Download size={16} /> SVG
        </button>
      </div>
    </div>
  );
}
