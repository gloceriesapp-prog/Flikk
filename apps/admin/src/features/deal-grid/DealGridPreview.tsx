/* eslint-disable @next/next/no-img-element -- admin preview of remote artwork */
import { dealFade, type DealGrid, type DealTile } from '../../../../../packages/home-content/dealGrid.js';

function Small({ tile, grid }: { tile: DealTile; grid: DealGrid }) {
  return (
    <div className="flex h-[120px] flex-col items-center overflow-hidden rounded-xl" style={{ background: grid.cardColor, color: grid.textColor }}>
      {tile.badge ? <span className="rounded-b-lg bg-black/55 px-2 text-[9px] font-bold leading-4 text-white">{tile.badgeLead} {tile.badge}</span> : null}
      <span className="line-clamp-2 px-1 pt-1 text-center text-[11px] font-bold leading-[13px]">{tile.title}</span>
      {tile.imageUrl ? <img src={tile.imageUrl} alt="" className="mt-auto h-[60px] w-full object-contain object-bottom" /> : null}
    </div>
  );
}

// The block as a 360 dp phone draws it, under the header colour.
export function DealGridPreview({ grid }: { grid: DealGrid }) {
  return (
    <div className="w-[360px] self-center overflow-hidden rounded-2xl border border-border" aria-label="Deal grid preview">
      <div className="h-10" style={{ background: `linear-gradient(${dealFade(grid)}, ${grid.headerColor})` }} />
      <div className="p-3" style={{ background: grid.backgroundColor }}>
        {grid.bannerImages[0] ? <img src={grid.bannerImages[0]} alt="" className="mb-3 h-[75px] w-full object-cover" /> : null}
        <div className="grid grid-cols-3 gap-3">
          <div className="row-span-2 flex flex-col items-center overflow-hidden rounded-xl pt-3 text-center" style={{ background: grid.cardColor, color: grid.textColor }}>
            <span className="px-2 text-[13px] font-extrabold uppercase leading-[15px]">{grid.tallTitle || 'Title'}</span>
            <span className="mt-6 px-2 text-xs opacity-80">{grid.products[0]?.name ?? 'Your products'}</span>
          </div>
          {grid.tiles.map((tile, i) => <Small key={i} tile={tile} grid={grid} />)}
        </div>
      </div>
    </div>
  );
}
