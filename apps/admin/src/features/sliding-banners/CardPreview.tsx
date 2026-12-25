import type { SlidingCard } from '../../../../../packages/home-content/slidingBanners.js';

// The app's 240 × 166 card, drawn 1 dp = 1 px.
export function CardPreview({ card }: { card: SlidingCard }) {
  return (
    <div className="relative h-[166px] w-[240px] shrink-0 overflow-hidden rounded-[11px] px-[13px] pt-[14px] text-white"
      style={{ background: `linear-gradient(180deg, ${card.bgFrom}, ${card.bgTo})` }}>
      {card.imageUrl ? <img src={card.imageUrl} alt="" className={card.imageFit === 'cover' ? 'absolute inset-0 h-full w-full object-cover' : 'absolute bottom-0 right-0 h-[64%] w-[62%] object-contain object-right-bottom'} /> : null}
      <p className="relative line-clamp-2 text-[15.5px] font-extrabold leading-[17.5px]">{card.title}</p>
      <p className="relative mt-[5px] line-clamp-2 max-w-[78%] text-[11px] leading-[13px] opacity-90">{card.subtitle}</p>
      {card.buttonLabel ? <span className="absolute bottom-[13px] left-[13px] flex h-[23px] min-w-[63px] items-center justify-center rounded-md bg-white px-[9px] text-[10.5px] font-bold text-[#101C10]">{card.buttonLabel}</span> : null}
    </div>
  );
}
