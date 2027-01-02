import type { SlidingCard } from '../../../../../packages/home-content/slidingBanners.js';

// The app's row on a 360 wide phone, drawn 1 dp = 1 px: cards of 90 × 115.
export function CardsPreview({ cards, frame }: { cards: SlidingCard[]; frame?: [string, string] }) {
  if (frame) return (
    <div className="w-[360px] max-w-full overflow-x-auto rounded-xl border border-border bg-white py-3" aria-label="Preview">
      <div className="flex w-max gap-[9px] px-[13px]">
        {cards.map((card, i) => (
          <div key={i} className="h-[126px] w-[99px] shrink-0 rounded-[20px] p-[2px]" style={{ background: `linear-gradient(180deg, ${frame[0]}, ${frame[1]})` }}>
            <div className="h-full rounded-[18px] bg-white p-[3px]">
              <div className="relative h-full overflow-hidden rounded-[15px] px-[6px] pt-[10px] text-center text-white" style={{ background: `linear-gradient(180deg, ${card.bgFrom}, ${card.bgTo})` }}>
                {card.bgImageUrl ? <img src={card.bgImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
                {card.imageUrl ? <img src={card.imageUrl} alt="" className="absolute bottom-[3px] left-1 h-1/2 w-[calc(100%-8px)] object-contain object-bottom" /> : null}
                <p className="relative line-clamp-2 text-[12.5px] font-bold leading-[15px]" style={{ color: card.titleColor }}>{card.title}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div className="w-[360px] max-w-full overflow-x-auto rounded-xl border border-border bg-white py-3" aria-label="Preview">
      <div className="flex w-max gap-[11px] px-3">
        {cards.map((card, i) => (
          <div key={i} className="relative h-[115px] w-[90px] shrink-0 overflow-hidden rounded-[14px] px-[9px] pt-[10px] text-white"
            style={{ background: `linear-gradient(180deg, ${card.bgFrom}, ${card.bgTo})` }}>
            {card.bgImageUrl ? <img src={card.bgImageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
            {card.imageUrl ? <img src={card.imageUrl} alt="" className="absolute bottom-[3px] left-1 h-1/2 w-[calc(100%-8px)] rounded-[10px] object-contain object-bottom" /> : null}
            <p className="relative line-clamp-2 text-[11.5px] font-semibold leading-[13.5px]" style={{ color: card.titleColor }}>{card.title}</p>
            {card.title ? <span className="relative mt-[5px] flex h-3 w-[19px] items-center justify-center rounded-full bg-white/30 text-[10px] leading-none">→</span> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
