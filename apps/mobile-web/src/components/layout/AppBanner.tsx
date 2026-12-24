import Image from "next/image";

export const PLAY_STORE = "https://play.google.com/store/apps/details?id=com.gloceries.customer";
// No App Store listing yet: iPhone and desktop go to the site's app page.
export const APP_PAGE = "https://gloceries.com/app";

// Pinned black strip inviting web shoppers to install the app.
export function AppBanner({ android }: { android: boolean }) {
  return (
    <div className="sticky top-0 z-50 flex h-[var(--top-bar)] items-center gap-2.5 bg-black px-3.5">
      <Image src="/app-icon.png" alt="Gloceries" width={38} height={38} className="shrink-0 rounded-[8px]" priority />
      <p className="min-w-0 flex-1 text-[13px] leading-[17px] font-semibold text-white">Best offers just for you on the Gloceries App!</p>
      <a
        href={android ? PLAY_STORE : APP_PAGE}
        target="_blank"
        rel="noopener"
        className="press flex h-[38px] shrink-0 items-center rounded-full bg-action px-4 text-[14px] font-bold text-white/95"
      >
        GET APP
      </a>
    </div>
  );
}
