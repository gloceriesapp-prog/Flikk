'use client';

import { twoLineTitle, type SpotlightCard } from '../../../../../packages/home-content/spotlightCards.js';

interface Props {
  card: Pick<SpotlightCard, 'title' | 'imageUrl' | 'bgFrom' | 'bgTo' | 'textTheme' | 'imageFit' | 'showOverlay'>;
  muted?: boolean;
}

/** Matches the app's card (apps/customer CategoryCard.tsx): ring, centred title, glow. */
export function SpotlightCardPreview({ card, muted = false }: Props) {
  const titleColor = card.textTheme === 'light' ? '#FFFFFF' : '#101C10';
  const cover = card.imageFit === 'cover';

  return (
    <div
      className={`h-[142px] w-[108px] shrink-0 rounded-[20px] p-[2.5px] ${muted ? 'opacity-45' : ''}`}
      style={{ background: 'linear-gradient(225deg, #FFC531, #FF6A2B)' }}
    >
      <div className="h-full w-full rounded-[17.5px] bg-white p-[2.5px]">
        <div
          className="relative h-full w-full overflow-hidden rounded-[15px]"
          style={{ background: `linear-gradient(180deg, ${card.bgFrom} 0%, ${card.bgTo} 100%)` }}
        >
          {cover && card.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="absolute -bottom-[18px] left-1/2 h-[92px] w-[92px] -translate-x-1/2 rounded-full bg-white/20" />
          )}
          <span className="absolute inset-0 bg-gradient-to-br from-white/30 via-transparent to-transparent" />
          {card.showOverlay ? (
            <p
              className="relative z-10 line-clamp-2 whitespace-pre-line px-2 pt-[10px] text-center text-[14px] font-extrabold leading-[17px] tracking-[-0.2px]"
              style={{ color: titleColor }}
            >
              {twoLineTitle(card.title.trim() || 'Card title')}
            </p>
          ) : null}
          {!cover && card.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.imageUrl} alt="" className="pointer-events-none absolute bottom-[5px] left-[6px] h-[56%] w-[calc(100%-12px)] object-contain object-bottom" />
          ) : null}
        </div>
      </div>
    </div>
  );
}
