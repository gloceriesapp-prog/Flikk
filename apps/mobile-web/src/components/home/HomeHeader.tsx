"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Pin } from "@/lib/pin";
import { Icon } from "@/components/layout/Icon";
import { ProfileIcon } from "@/components/layout/NavIcons";
import { LocationSheet } from "@/components/location/LocationSheet";

const COMPACT_AFTER_PX = 120;

export function HomeHeader({ pin, etaMinutes }: { pin: Pin | null; etaMinutes: number }) {
  // No saved pin: open the sheet straight away.
  const [sheetOpen, setSheetOpen] = useState(!pin);
  const [compact, setCompact] = useState(false);

  // Address + search scroll away; a slim bar fades in under the app banner.
  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > COMPACT_AFTER_PX);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const profile = (
    <Link href="/account" aria-label="Your account" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ink/80 text-white">
      <ProfileIcon active />
    </Link>
  );

  return (
    <>
      <header className="bg-white px-4 pt-5 pb-1">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setSheetOpen(true)} className="min-w-0 flex-1 text-left">
            <span className="flex items-center gap-2">
              <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-action text-white">
                <Icon name="navigate" size={14} />
              </span>
              <span className="truncate text-[17px] leading-[22px] font-extrabold tracking-[-0.03em]">
                {pin ? `Delivery to ${pin.label}` : "Choose delivery location"}
              </span>
              <Icon name="chevronDown" size={16} strokeWidth={2.5} className="shrink-0" />
            </span>
            <span className="mt-1 block truncate text-[13.5px] leading-[17px] text-ink-3">
              {pin ? `${etaMinutes} mins delivery from stores near ${pin.label}` : "Set your location to see stores near you"}
            </span>
          </button>
          {profile}
        </div>
        <Link
          href="/search"
          className="mt-3.5 flex h-12 items-center justify-between rounded-xl border border-[#E2E2E7] bg-white px-4 text-[15px] text-ink-4"
        >
          Search for &ldquo;fish, milk, atta&rdquo;
          <Icon name="search" size={20} className="text-ink" />
        </Link>
      </header>

      <div
        className={`fixed inset-x-0 top-[var(--top-bar)] z-30 mx-auto flex h-[60px] max-w-[480px] items-center justify-between bg-white px-4 shadow-[0_2px_8px_rgb(16_28_16/0.06)] transition-opacity duration-150 ease-in ${
          compact ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        aria-hidden={!compact}
      >
        <button type="button" tabIndex={compact ? 0 : -1} onClick={() => setSheetOpen(true)} className="text-left">
          <span className="block text-[16px] leading-[21px] font-bold">Gloceries</span>
          <span className="flex items-center gap-0.5 text-[13px] leading-[17px] text-lime-deep">
            <Icon name="bolt" size={12} />
            {etaMinutes} MINS delivery
          </span>
        </button>
        <Link href="/search" tabIndex={compact ? 0 : -1} aria-label="Search" className="grid h-10 w-10 place-items-center">
          <Icon name="search" size={20} />
        </Link>
      </div>

      <LocationSheet open={sheetOpen} current={pin} onClose={() => setSheetOpen(false)} />
    </>
  );
}
