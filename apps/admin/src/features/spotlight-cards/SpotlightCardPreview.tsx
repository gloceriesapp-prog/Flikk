'use client';

import { type SpotlightCard } from '../../../../../packages/home-content/spotlightCards.js';

interface Props {
  card: Pick<SpotlightCard, 'title' | 'imageUrl' | 'logoUrl' | 'bgFrom' | 'bgTo' | 'imageFit' | 'showOverlay'>;
  muted?: boolean;
}

/** Matches the app's card (apps/customer CategoryCard.tsx): picture with a top tab. */
export function SpotlightCardPreview({ card, muted = false }: Props) {
  const cover = card.imageFit === 'cover';

  return (
    <div className={`h-[142px] w-[108px] shrink-0 rounded-[20px] border-[1.5px] border-[#E3E5E9] bg-white p-[2.5px] ${muted ? 'opacity-45' : ''}`}>
      <div className="relative h-full w-full overflow-hidden rounded-[16px]" style={{ background: `linear-gradient(180deg, ${card.bgFrom} 0%, ${card.bgTo} 100%)` }}>
        {card.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={card.imageUrl} alt="" className={cover ? 'absolute inset-0 h-full w-full object-cover' : 'absolute bottom-[5px] left-[4px] h-[64%] w-[calc(100%-8px)] object-contain object-bottom'} />
        ) : null}
        {card.showOverlay ? (
          <div className="absolute left-1/2 top-0 z-10 flex min-h-[30px] w-[82%] -translate-x-1/2 items-center justify-center rounded-b-[14px] bg-white px-1 py-1">
            {card.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={card.logoUrl} alt="" className="h-[24px] w-full object-contain" />
            ) : (
              <p className="line-clamp-2 text-center text-[11.5px] font-semibold leading-[13px] text-[#101C10]">{card.title.trim() || 'Card title'}</p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
