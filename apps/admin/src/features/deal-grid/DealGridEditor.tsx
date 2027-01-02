'use client';

import {
  DEAL_BADGE_MAX, DEAL_MAX_BANNERS, dealFade, DEAL_TILE_TITLE_MAX, DEAL_TITLE_MAX,
  type DealGrid, type DealTile,
} from '../../../../../packages/home-content/dealGrid.js';
import { Destination, FIELD, LABEL, Picture } from '../home-fields/HomeFields';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';
import { DealGridPreview } from './DealGridPreview';
import { ProductList } from './ProductList';

const COLOURS = [['headerColor', 'App top colour'], ['backgroundColor', 'Background colour'], ['cardColor', 'Card colour'], ['textColor', 'Text colour']] as const;

interface Props {
  value: DealGrid;
  options: SpotlightCardsAdminResponse;
  onChange: (next: DealGrid) => void;
  onError: (message: string) => void;
}

// One tall card whose product keeps changing, beside four small cards.
export function DealGridEditor({ value, options, onChange, onError }: Props) {
  const patch = (next: Partial<DealGrid>) => onChange({ ...value, ...next });
  const patchTile = (at: number, next: Partial<DealTile>) => patch({ tiles: value.tiles.map((item, i) => (i === at ? { ...item, ...next } : item)) });
  const banners = value.bannerImages;
  const setBanner = (at: number, url: string) => {
    const next = [...banners];
    next[at] = url;
    patch({ bannerImages: next.filter(Boolean) });
  };

  return (
    <section className="flex flex-col gap-4" aria-label="Deal grid">
      <div>
        <h2 className="text-sm font-semibold text-ink">Deal grid</h2>
        <p className="mt-1 text-sm text-muted">One tall card that goes through your products, and four small cards.</p>
      </div>
      <DealGridPreview grid={value} />
      <label className={LABEL}>When
        <select className={FIELD} value={value.showWhen} onChange={(e) => patch({ showWhen: e.target.value as DealGrid['showWhen'] })}>
          <option value="always">Always</option>
          <option value="after-welcome">After the customer has no welcome gifts left</option>
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-4">
        {COLOURS.map(([key, label]) => (
          <label key={key} className={LABEL}>{label}
            <input type="color" value={value[key]} onChange={(e) => patch({ [key]: e.target.value.toUpperCase() })} />
            <span className="text-muted">{value[key]}</span>
          </label>
        ))}
      </div>
      <label className={LABEL}>Top fade colour (the very top of the app, fading into the top colour)
        <input type="color" value={dealFade(value)} onChange={(e) => patch({ fadeColor: e.target.value.toUpperCase() })} />
        <span className="text-muted">{value.fadeColor || 'Automatic'}</span>
      </label>
      {value.fadeColor ? <button type="button" className="self-start text-sm underline" onClick={() => patch({ fadeColor: '' })}>Use automatic fade</button> : null}
      {Array.from({ length: Math.min(banners.length + 1, DEAL_MAX_BANNERS) }, (_, i) => (
        <Picture key={i} label={`Banner ${i + 1} above the cards (1080 × 240, optional)`} value={banners[i] ?? ''} onChange={(url) => setBanner(i, url)} onError={onError} />
      ))}
      <label className={LABEL}>Tall card title
        <input className={FIELD} maxLength={DEAL_TITLE_MAX} value={value.tallTitle} onChange={(e) => patch({ tallTitle: e.target.value })} />
      </label>
      <ProductList value={value.products} onChange={(products) => patch({ products })} />
      {value.tiles.map((tile, at) => (
        <div key={at} className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
          <label className={LABEL}>Small card {at + 1} title
            <input className={FIELD} maxLength={DEAL_TILE_TITLE_MAX} value={tile.title} onChange={(e) => patchTile(at, { title: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className={LABEL}>Badge first word
              <input className={FIELD} maxLength={DEAL_BADGE_MAX} value={tile.badgeLead} onChange={(e) => patchTile(at, { badgeLead: e.target.value })} />
            </label>
            <label className={LABEL}>Badge (empty = none)
              <input className={FIELD} maxLength={DEAL_BADGE_MAX} value={tile.badge} onChange={(e) => patchTile(at, { badge: e.target.value })} />
            </label>
          </div>
          <Picture label={`Small card ${at + 1} picture (400 × 280, no background)`} value={tile.imageUrl} onChange={(imageUrl) => patchTile(at, { imageUrl })} onError={onError} />
          <Destination item={tile} options={options} onChange={(next) => patchTile(at, next)} />
        </div>
      ))}
    </section>
  );
}
