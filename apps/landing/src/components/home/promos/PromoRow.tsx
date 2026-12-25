'use client';
// A sideways row of promo cards with a "2/3" pager. Cards come from the admin layout.
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PromoCard } from '../../../../../../packages/home-content/webHome.js';
import { SectionHeader } from '../SectionHeader';

export function PromoRow({ title, cards }: { title: string; cards: PromoCard[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [page, setPage] = useState({ current: 1, total: 1 });

  const measure = useCallback(() => {
    const node = track.current;
    if (!node) return;
    const step = node.firstElementChild?.getBoundingClientRect().width ?? node.clientWidth;
    const perView = Math.max(1, Math.round(node.clientWidth / step));
    const total = Math.max(1, cards.length - perView + 1);
    const atEnd = node.scrollLeft + node.clientWidth >= node.scrollWidth - 2;
    const current = atEnd ? total : Math.min(total, Math.round(node.scrollLeft / step) + 1);
    // Keep the same object when nothing changed, so scrolling does not re-render.
    setPage((last) => (last.current === current && last.total === total ? last : { current, total }));
  }, [cards.length]);
  // Also measures when first shown and whenever the row changes width.
  useEffect(() => {
    if (!track.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(track.current);
    return () => observer.disconnect();
  }, [measure]);
  function move(by: number) {
    const node = track.current;
    node?.scrollBy({ left: by * (node.firstElementChild?.getBoundingClientRect().width ?? 300), behavior: 'smooth' });
  }

  return (
    <section className="home-section">
      <SectionHeader title={title} />
      <ul
        className="home-promos"
        ref={track}
        onScroll={measure}
      >
        {cards.map((card, index) => (
          <li key={`${index}-${card.title}`}>
            <Link href={card.link} className="home-promo" style={{ ['--promo-bg' as string]: card.bg }}>
              {card.imageUrl && (
                <Image unoptimized src={card.imageUrl} alt="" fill sizes="320px" className="home-promo-photo object-cover" />
              )}
              {card.sponsor && (
                <span className="home-promo-tag">
                  Powered by<b>{card.sponsor}</b>
                </span>
              )}
              <span className="home-promo-copy">
                <strong>{card.title}</strong>
                {card.subtitle && <span>{card.subtitle}</span>}
                {card.buttonLabel && <em>{card.buttonLabel}</em>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {page.total > 1 && (
        <div className="home-pager">
          <button type="button" aria-label="Previous cards" disabled={page.current === 1} onClick={() => move(-1)} />
          <span aria-live="polite">
            {page.current}/{page.total}
          </span>
          <button type="button" aria-label="Next cards" disabled={page.current === page.total} onClick={() => move(1)} />
        </div>
      )}
    </section>
  );
}
