'use client';

import { useState } from 'react';
import {
  CAMPAIGN_COLOURS, CAMPAIGN_FOOTER_MAX, CAMPAIGN_MAX_CARDS, CAMPAIGN_SECONDS, CAMPAIGN_TILE_TITLE_MAX,
  type CampaignCard, type CampaignTile, type Campaigns,
} from '../../../../../packages/home-content/campaignCards.js';
import { Destination, FIELD, LABEL, Picture } from '../home-fields/HomeFields';
import type { SpotlightCardsAdminResponse } from '../spotlight-cards/types';
import { CampaignPreview } from './CampaignPreview';

const newTile = (): CampaignTile => ({ title: '', imageUrl: '', targetType: 'search', targetId: '', targetParentId: '' });
const newCard = (first?: CampaignCard): CampaignCard => ({
  headerImageUrl: '', ...CAMPAIGN_COLOURS, ...(first ? { headerColor: first.headerColor } : {}),
  footer: 'See Full Collection', targetType: 'search', targetId: '', targetParentId: '',
  tiles: Array.from({ length: 6 }, newTile),
});
const COLOURS = [['headerColor', 'App top colour'], ['cardColor', 'Card colour'], ['textColor', 'Text colour']] as const;

interface Props {
  value: Campaigns;
  options: SpotlightCardsAdminResponse;
  onChange: (next: Campaigns) => void;
  onError: (message: string) => void;
}

// The sliding campaign cards under the category tabs. Saved with the panel.
export function CampaignCardsEditor({ value, options, onChange, onError }: Props) {
  const [selected, setSelected] = useState(0);
  const index = Math.min(selected, value.cards.length - 1);
  const card = value.cards[index];
  const patch = (next: Partial<Campaigns>) => onChange({ ...value, ...next });
  const patchCard = (next: Partial<CampaignCard>) => patch({ cards: value.cards.map((item, i) => (i === index ? { ...item, ...next } : item)) });
  const patchTile = (at: number, next: Partial<CampaignTile>) => patchCard({ tiles: card!.tiles.map((item, i) => (i === at ? { ...item, ...next } : item)) });
  const move = (by: number) => {
    const cards = [...value.cards];
    const [item] = cards.splice(index, 1);
    cards.splice(index + by, 0, item!);
    patch({ cards });
    setSelected(index + by);
  };
  const setTileCount = (count: number) => patchCard({ tiles: Array.from({ length: count }, (_, i) => card!.tiles[i] ?? newTile()) });

  return (
    <section className="flex flex-col gap-4" aria-label="Campaign cards">
      <div>
        <h2 className="text-sm font-semibold text-ink">Campaign cards</h2>
        <p className="mt-1 text-sm text-muted">Big cards under the category tabs that slide on their own; the top of the app takes the colour of the card in front.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>When
          <select className={FIELD} value={value.showWhen} onChange={(e) => patch({ showWhen: e.target.value as Campaigns['showWhen'] })}>
            <option value="always">Always</option>
            <option value="after-welcome">After the customer has no welcome gifts left</option>
          </select>
        </label>
        <label className={LABEL}>Seconds per card ({CAMPAIGN_SECONDS[0]}–{CAMPAIGN_SECONDS[2]})
          <input type="number" className={FIELD} min={CAMPAIGN_SECONDS[0]} max={CAMPAIGN_SECONDS[2]} value={value.seconds} onChange={(e) => patch({ seconds: Number(e.target.value) })} />
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {value.cards.map((_, i) => (
          <button key={i} type="button" aria-pressed={i === index} onClick={() => setSelected(i)}
            className={`rounded-lg border px-3 py-1.5 text-sm ${i === index ? 'border-ink bg-ink text-white' : 'border-border text-ink'}`}>Card {i + 1}</button>
        ))}
        {value.cards.length < CAMPAIGN_MAX_CARDS && (
          <button type="button" className="rounded-lg border border-border px-3 py-1.5 text-sm" onClick={() => { patch({ cards: [...value.cards, newCard(value.cards[0])] }); setSelected(value.cards.length); }}>Add campaign card</button>
        )}
      </div>

      {card && (
        <div className="flex flex-col gap-4 rounded-xl border border-border p-4">
          <div className="flex gap-3 text-xs text-muted">
            <button type="button" disabled={index === 0} onClick={() => move(-1)}>Move left</button>
            <button type="button" disabled={index === value.cards.length - 1} onClick={() => move(1)}>Move right</button>
            <button type="button" className="text-red-600" onClick={() => patch({ cards: value.cards.filter((_, i) => i !== index) })}>Remove card</button>
          </div>
          <CampaignPreview card={card} />
          <Picture label="Header picture (1080 × 310)" value={card.headerImageUrl} onChange={(headerImageUrl) => patchCard({ headerImageUrl })} onError={onError} />
          <div className="grid gap-3 sm:grid-cols-3">
            {COLOURS.map(([key, label]) => (
              <label key={key} className={LABEL}>{label}
                <input type="color" value={card[key]} onChange={(e) => patchCard({ [key]: e.target.value.toUpperCase() })} />
                <span className="text-muted">{card[key]}</span>
              </label>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={LABEL}>Bottom words (empty = no bottom line)
              <input className={FIELD} maxLength={CAMPAIGN_FOOTER_MAX} value={card.footer} onChange={(e) => patchCard({ footer: e.target.value })} />
            </label>
            <label className={LABEL}>Tiles
              <select className={FIELD} value={card.tiles.length} onChange={(e) => setTileCount(Number(e.target.value))}>
                <option value={3}>3 (one row)</option>
                <option value={6}>6 (two rows)</option>
              </select>
            </label>
            <Destination item={card} options={options} onChange={(next) => patchCard(next)} />
          </div>
          {card.tiles.map((tile, at) => (
            <div key={at} className="grid gap-3 rounded-lg border border-border p-3 sm:grid-cols-2">
              <label className={LABEL}>Tile {at + 1} title
                <input className={FIELD} maxLength={CAMPAIGN_TILE_TITLE_MAX} value={tile.title} onChange={(e) => patchTile(at, { title: e.target.value })} />
              </label>
              <Picture label={`Tile ${at + 1} picture (400 × 400, no background)`} value={tile.imageUrl} onChange={(imageUrl) => patchTile(at, { imageUrl })} onError={onError} />
              <Destination item={tile} options={options} onChange={(next) => patchTile(at, next)} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
