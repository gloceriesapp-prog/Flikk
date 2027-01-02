'use client';

import { useEffect, useState } from 'react';

function buildFrameUrl(search: string, pathname: string): string {
  const params = new URLSearchParams(search);
  params.delete('mobile');
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Development-only toggle to preview the responsive <768px mobile UI inside a 390px viewport. */
export function DevMobilePreview() {
  const [mounted, setMounted] = useState(false);
  const [inFrame, setInFrame] = useState(true);
  const [mobileMode, setMobileMode] = useState(false);
  const [frameSrc, setFrameSrc] = useState('/');

  useEffect(() => {
    const sync = () => {
      const nested = window.self !== window.top;
      const params = new URLSearchParams(window.location.search);
      setInFrame(nested);
      setMobileMode(!nested && params.get('mobile') === '1');
      setFrameSrc(buildFrameUrl(window.location.search, window.location.pathname));
      setMounted(true);
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  if (!mounted || inFrame) return null;

  const toggle = (next: boolean) => {
    const url = new URL(window.location.href);
    if (next) url.searchParams.set('mobile', '1');
    else url.searchParams.delete('mobile');
    window.history.pushState({}, '', url.toString());
    setMobileMode(next);
    setFrameSrc(buildFrameUrl(url.search, url.pathname));
  };

  if (mobileMode) {
    return (
      <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-slate-950/95 p-4">
        <div className="flex w-full max-w-[390px] items-center justify-between text-xs text-slate-300">
          <span className="font-semibold">Mobile UI Preview (390px)</span>
          <button
            type="button"
            onClick={() => toggle(false)}
            className="rounded-full bg-white px-3 py-1.5 font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            Back to Desktop
          </button>
        </div>
        <iframe
          title="Mobile UI preview"
          src={frameSrc}
          className="h-[min(844px,calc(100dvh-76px))] w-[390px] max-w-full rounded-[28px] border-[6px] border-slate-800 bg-white shadow-2xl"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggle(true)}
      className="fixed right-4 bottom-4 z-[90] hidden lg:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-lg hover:bg-slate-50 cursor-pointer"
    >
      Mobile UI
    </button>
  );
}
