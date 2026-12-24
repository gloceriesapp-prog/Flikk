"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export interface Slide {
  key: string;
  title: string;
  imageUrl: string;
  href: string;
  color: string;
}

const AUTOPLAY_MS = 4000;

// Swipeable promo cards: one card plus a peek of the next, snapping per card.
// Auto-advances every 4s (wraps to the start); pauses while the user touches
// it, while the tab is hidden, and never runs with reduced motion.
export function PromoCarousel({ slides }: { slides: Slide[] }) {
  const rail = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const held = useRef(false);

  // Active slide = the one whose left edge is nearest the rail's.
  const onScroll = () => {
    const el = rail.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const step = card.offsetWidth + 12;
    setIndex(Math.min(slides.length - 1, Math.max(0, Math.round(el.scrollLeft / step))));
  };

  useEffect(() => {
    if (slides.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      const el = rail.current;
      if (!el || held.current || document.hidden) return;
      const cards = el.children;
      const current = Math.round(el.scrollLeft / ((cards[0] as HTMLElement).offsetWidth + 12));
      const next = (current + 1) % cards.length;
      el.scrollTo({ left: (cards[next] as HTMLElement).offsetLeft - el.offsetLeft - 16, behavior: "smooth" });
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (slides.length === 0) return null;

  return (
    <section aria-roledescription="carousel" aria-label="Offers" className="mt-4">
      <div
        ref={rail}
        onScroll={onScroll}
        onPointerDown={() => (held.current = true)}
        onPointerUp={() => (held.current = false)}
        onPointerCancel={() => (held.current = false)}
        className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4"
      >
        {slides.map((slide, i) => (
          <Link
            key={slide.key}
            href={slide.href}
            aria-label={`${slide.title}, offer ${i + 1} of ${slides.length}`}
            className="press relative aspect-[3/1] w-[88%] shrink-0 snap-start overflow-hidden rounded-2xl"
            style={{ backgroundColor: slide.color }}
          >
            <Image src={slide.imageUrl} alt="" fill sizes="(max-width: 480px) 88vw, 420px" className="object-cover" priority={i === 0} />
          </Link>
        ))}
      </div>

      {slides.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
          {index > 0 && <span className="h-1.5 w-1.5 rounded-full bg-ink/25" />}
          <span className="rounded-full bg-ink/80 px-2 py-0.5 text-[11px] leading-[14px] font-bold text-white">
            {index + 1}/{slides.length}
          </span>
          {index < slides.length - 1 && <span className="h-1.5 w-1.5 rounded-full bg-ink/25" />}
        </div>
      )}
    </section>
  );
}
