'use client';

import Image from 'next/image';
import { useSyncExternalStore } from 'react';
import { SITE } from '@/lib/seo/config';
import { useWebHome } from '@/components/home/useWebHome';

// Phone-width "get the app" strip at the top of the header. iPhone and iPad
// see "Coming soon" until NEXT_PUBLIC_IOS_URL is set.
const subscribe = () => () => {};
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
// The server cannot know the device, so it renders no action until hydrated.
const unknown = () => null;

export function AppBanner() {
  const ios = useSyncExternalStore<boolean | null>(subscribe, isIos, unknown);
  const home = useWebHome();
  const href = ios ? SITE.iosUrl : SITE.androidUrl;

  if (home && !home.mobileAppStrip) return null;

  return (
    <aside aria-label="Gloceries app" className="flex min-h-15 items-center gap-3 bg-slate-950 px-4 py-2 text-white md:hidden">
      <Image src={SITE.logoPath} alt="" width={36} height={36} className="shrink-0 rounded-lg" />
      <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug">
        {ios && !SITE.iosUrl ? 'Gloceries for iPhone' : 'Get the Gloceries app'}
        <span className="block text-xs font-normal text-slate-300">Local shops at home</span>
      </p>
      {ios === null ? null : href ? (
        <a href={href} className="inline-flex h-11 shrink-0 items-center rounded-full bg-blue-600 px-5 text-[13px] font-bold uppercase text-white">
          Get app
        </a>
      ) : (
        <span className="shrink-0 rounded-full border border-slate-600 px-4 py-2 text-xs font-semibold text-slate-200">
          Coming soon
        </span>
      )}
    </aside>
  );
}
