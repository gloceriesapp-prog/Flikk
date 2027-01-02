/* eslint-disable @next/next/no-img-element -- admin preview of remote artwork */
import type { CampaignCard } from '../../../../../packages/home-content/campaignCards.js';

// One card as the phone draws it: 280 wide, with the app's top colour behind.
export function CampaignPreview({ card }: { card: CampaignCard }) {
  return (
    <div className="self-center rounded-2xl px-4 pb-4" style={{ background: `linear-gradient(${card.headerColor} 40px, #FFFFFF 40px)` }} aria-label="Card preview">
      <div className="h-10" />
      <div className="w-[280px] overflow-hidden rounded-2xl" style={{ background: card.cardColor, color: card.textColor }}>
        {card.headerImageUrl
          ? <img src={card.headerImageUrl} alt="" className="h-[80px] w-full object-cover" />
          : <div className="flex h-[80px] items-center justify-center bg-black/10 text-xs">Header picture</div>}
        <div className="grid grid-cols-3 gap-2 p-2">
          {card.tiles.map((tile, i) => (
            <div key={i} className="flex h-[92px] flex-col rounded-xl bg-black/5 p-1.5">
              <span className="line-clamp-2 text-[11px] font-bold leading-[13px]">{tile.title}</span>
              {tile.imageUrl ? <img src={tile.imageUrl} alt="" className="mt-auto h-[54px] w-full object-contain" /> : null}
            </div>
          ))}
        </div>
        {card.footer ? <div className="pb-2.5 text-center text-xs font-medium">{card.footer}</div> : null}
      </div>
    </div>
  );
}
