'use client';

import { useState } from 'react';
import { DEAL_ZONE_COIN_ICONS, type DealZoneCoinIcon } from '../../../../../packages/home-content/dealZone.js';
import type { DealZoneCoinDTO, DealZoneSectionDTO } from './types';

interface Props {
  initialCoins: DealZoneCoinDTO[];
  sections: DealZoneSectionDTO[];
  busy: boolean;
  disabled?: boolean;
  onSave: (coins: DealZoneCoinDTO[]) => Promise<void>;
}

export function OfferCoinsEditor({ initialCoins, sections, busy, disabled = false, onSave }: Props) {
  const [coins, setCoins] = useState<DealZoneCoinDTO[]>(initialCoins);

  function patch(index: number, next: Partial<DealZoneCoinDTO>) {
    setCoins((prev) => prev.map((coin, i) => (i === index ? { ...coin, ...next } : coin)));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 md:grid-cols-2">
        {coins.map((coin, index) => (
          <div key={coin.id} className="flex flex-col gap-3 rounded-xl border border-border bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1E5B33] text-xs font-extrabold text-[#FFE234]">
                  {coin.badgeText || '%'}
                </span>
                <span className="text-sm font-semibold text-ink">{coin.label || 'Untitled coin'}</span>
              </div>
              <label className="flex items-center gap-1.5 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={coin.enabled}
                  disabled={disabled}
                  onChange={(e) => patch(index, { enabled: e.target.checked })}
                />
                Visible
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs text-muted">
                Label
                <input
                  value={coin.label}
                  disabled={disabled}
                  maxLength={32}
                  onChange={(e) => patch(index, { label: e.target.value })}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-sm text-ink"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted">
                Badge text
                <input
                  value={coin.badgeText}
                  disabled={disabled}
                  maxLength={8}
                  onChange={(e) => patch(index, { badgeText: e.target.value })}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-sm font-semibold text-ink"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs text-muted">
                Icon style
                <select
                  value={coin.iconKey}
                  disabled={disabled}
                  onChange={(e) => patch(index, { iconKey: e.target.value as DealZoneCoinIcon })}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-sm text-ink"
                >
                  {DEAL_ZONE_COIN_ICONS.map((icon) => (
                    <option key={icon} value={icon}>{icon}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted">
                Target section
                <select
                  value={coin.targetSlug ?? ''}
                  disabled={disabled}
                  onChange={(e) => patch(index, { targetSlug: e.target.value || null })}
                  className="rounded-lg border border-border px-2.5 py-1.5 text-sm text-ink"
                >
                  <option value="">None</option>
                  {sections.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.title}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        ))}
      </div>

      <div>
        <button
          type="button"
          disabled={busy || disabled}
          onClick={() => void onSave(coins)}
          className="rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
        >
          {busy ? 'Saving…' : 'Save offer coins'}
        </button>
      </div>
    </div>
  );
}
