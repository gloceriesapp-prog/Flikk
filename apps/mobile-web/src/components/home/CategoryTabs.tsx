"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { StripTab } from "@/lib/homeContent";
import { Icon } from "@/components/layout/Icon";

// The app's category tabs (HomeCategoryTabs): artwork + name per admin Home
// tab, under the search bar. Sticks below the compact header while scrolling
// and folds to names only, so the products keep the screen.
export function CategoryTabs({ tabs, active }: { tabs: StripTab[]; active: string | null }) {
  const sentinel = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      if (!sentinel.current || !nav.current) return;
      setStuck(sentinel.current.getBoundingClientRect().top < parseFloat(getComputedStyle(nav.current).top));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Keep the picked tab in view, and when switching tabs mid-page start the
  // new tab at its top (under the strip) instead of somewhere in the middle.
  useEffect(() => {
    const strip = nav.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    // Only when it's out of view: never yank a row the shopper is swiping.
    const hidden = strip && current && (current.offsetLeft < strip.scrollLeft || current.offsetLeft + current.clientWidth > strip.scrollLeft + strip.clientWidth);
    if (strip && current && hidden) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.clientWidth) / 2;
    if (strip && sentinel.current) {
      const top = sentinel.current.getBoundingClientRect().top;
      const stickyTop = parseFloat(getComputedStyle(strip).top);
      if (top < stickyTop) window.scrollBy({ top: top - stickyTop });
    }
  }, [active]);

  if (tabs.length === 0) return null;
  const all: StripTab = { key: "", title: "All", imageUrl: null };
  return (
    <>
      <div ref={sentinel} aria-hidden />
      <nav
        ref={nav}
        aria-label="Shop by"
        className={`no-scrollbar sticky top-[calc(var(--top-bar)+60px)] z-20 flex overflow-x-auto bg-white px-2 pt-1 ${stuck ? "shadow-[0_2px_8px_rgb(16_28_16/0.06)]" : ""}`}
      >
        {[all, ...tabs].map((tab) => {
          const selected = (active ?? "") === tab.key;
          return (
            <Link
              key={tab.key || "all"}
              href={tab.key ? `/?tab=${encodeURIComponent(tab.key)}` : "/"}
              scroll={false}
              aria-current={selected ? "page" : undefined}
              className={`relative flex w-[72px] shrink-0 flex-col items-center rounded-t-2xl px-1 pb-2 ${selected ? "bg-mist" : ""}`}
            >
              <span className={`grid w-11 place-items-end overflow-hidden transition-[height,opacity] duration-200 ${stuck ? "h-0 opacity-0" : "h-[52px] pt-2 opacity-100"}`}>
                {tab.imageUrl ? (
                  <Image src={tab.imageUrl} alt="" width={44} height={44} className="h-11 w-11 object-contain object-bottom" />
                ) : (
                  <Icon name="bag" size={26} className="mx-auto mb-1.5 text-ink" />
                )}
              </span>
              <span className={`mt-1 w-full truncate text-center text-[11.5px] leading-[15px] ${selected ? "font-bold text-ink" : "font-medium text-ink-2"}`}>{tab.title}</span>
              {selected && <span className="absolute bottom-0 h-[2.5px] w-3/5 rounded-t-sm bg-ink" />}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
