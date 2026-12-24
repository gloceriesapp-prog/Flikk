'use client';

import { ChevronRight } from '@/components/icons';
import type { SpotlightCard } from '../../../../../packages/home-content/spotlightCards.js';

interface Props {
  card: Pick<SpotlightCard, 'title' | 'imageUrl' | 'bgFrom' | 'bgTo' | 'textTheme' | 'imageFit' | 'showOverlay'>;
  muted?: boolean;
}

/** Pixel-accurate 104×133 preview matching apps/customer CategoryCard.tsx. */
export function SpotlightCardPreview({ card, muted = false }: Props) {
  const isLightText = card.textTheme === 'light';
  const titleColor = isLightText ? '#FFFFFF' : '#101C10';
  const arrowBg = isLightText ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.58)';

  return (
    <div
      className={`relative h-[133px] w-[104px] shrink-0 overflow-hidden rounded-[16px] ${muted ? 'opacity-45' : ''}`}
      style={{ background: `linear-gradient(180deg, ${card.bgFrom} 0%, ${card.bgTo} 100%)` }}
    >
      {card.imageFit === 'cover' && card.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={card.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : null}

      {card.showOverlay ? (
        <div className="relative z-10 px-[10px] pt-[10px]">
          <p
            className="line-clamp-2 text-[13.5px] font-bold leading-[16px] tracking-[-0.2px]"
            style={{ color: titleColor }}
          >
            {card.title.trim() || 'Card title'}
          </p>
          <span
            className="mt-[6px] inline-flex h-[16px] w-[24px] items-center justify-center rounded-full"
            style={{ backgroundColor: arrowBg, color: titleColor }}
          >
            <ChevronRight className="h-[11px] w-[11px]" strokeWidth={2.5} />
          </span>
        </div>
      ) : null}

      {card.imageFit !== 'cover' && card.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={card.imageUrl}
          alt=""
          className="pointer-events-none absolute bottom-0 left-[4px] right-[4px] z-0 h-[62%] w-[calc(100%-8px)] object-contain object-bottom"
        />
      ) : null}
    </div>
  );
}
