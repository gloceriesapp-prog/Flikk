'use client';
// Banner strip: three cards visible on desktop, swipeable on phones, auto
// advancing every 5s (paused on hover/focus and for reduced motion), with a
// "current/total" pager.
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { PROMO_BANNERS, type PromoBanner } from './promoBanners';

const AUTOPLAY_MS = 5000;

function BannerCard({ banner, priority }: { banner: PromoBanner; priority: boolean }) {
  return (
    <Link
      href={banner.href}
      className={`home-banner ${banner.dark ? 'dark' : ''}`}
      style={{ ['--banner-bg' as string]: banner.bg }}
      aria-label={`${banner.title}. ${banner.subtitle}`}
    >
      <div className="home-banner-photo">
        <Image src={banner.image} alt="" fill priority={priority} sizes="(max-width:768px) 60vw, 260px" className="object-cover" />
      </div>
      <div className="home-banner-copy">
        <span className="home-banner-eyebrow">{banner.eyebrow}</span>
        <p className="home-banner-title">{banner.title}</p>
        <p className="home-banner-sub">{banner.subtitle}</p>
        <span className="home-banner-cta">Shop now</span>
      </div>
    </Link>
  );
}

export function PromoCarousel() {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = PROMO_BANNERS.length;

  // Pager follows manual swipes too.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const card = el.firstElementChild as HTMLElement | null;
      if (card) setIndex(Math.round(el.scrollLeft / (card.offsetWidth + 16)));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      const el = track.current;
      const card = el?.firstElementChild as HTMLElement | null;
      if (!el || !card) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + card.offsetWidth + 16, behavior: 'smooth' });
    }, AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [paused]);

  return (
    <section
      className="home-banners"
      aria-roledescription="carousel"
      aria-label="Offers"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div ref={track} className="home-banner-track" data-lenis-prevent>
        {PROMO_BANNERS.map((banner, i) => (
          <BannerCard key={banner.id} banner={banner} priority={i < 3} />
        ))}
      </div>
      <div className="home-banner-pager" aria-hidden>
        <span className="home-banner-count">{Math.min(index + 1, total)}/{total}</span>
        <span className="home-banner-dot" />
        <span className="home-banner-dot" />
      </div>
    </section>
  );
}
