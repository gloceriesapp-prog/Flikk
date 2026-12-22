'use client';

import { useState } from 'react';

export function FestivalPreviewImage({ uri, className }: { uri: string; className: string }) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  // Existing settings also accept storage paths. The customer resolves those;
  // the preview avoids guessing a different storage origin.
  if (!/^https:\/\//i.test(uri) || failedUri === uri) return <span className="text-xs text-muted">Saved artwork</span>;
  // eslint-disable-next-line @next/next/no-img-element -- public uploaded media, preview only
  return <img src={uri} alt="Festival artwork preview" className={className} onError={() => setFailedUri(uri)} />;
}
