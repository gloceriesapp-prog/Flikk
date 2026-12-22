'use client';

import { useState } from 'react';
import type { DealZoneHeroConfig } from '../../../../../packages/home-content/dealZone.js';

interface Props {
  initial: DealZoneHeroConfig;
  busy: boolean;
  onSave: (hero: DealZoneHeroConfig) => Promise<void>;
}

export function HeroEditor({ initial, busy, onSave }: Props) {
  const [hero, setHero] = useState<DealZoneHeroConfig>(initial);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Main word
            <input
              value={hero.title}
              onChange={(e) => setHero({ ...hero, title: e.target.value })}
              className="rounded-lg border border-border px-3 py-2 text-sm text-ink"
              maxLength={24}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Accent word
            <input
              value={hero.accentTitle}
              onChange={(e) => setHero({ ...hero, accentTitle: e.target.value })}
              className="rounded-lg border border-border px-3 py-2 text-sm text-ink"
              maxLength={24}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
          Divider heading (Offer Zone)
          <input
            value={hero.eyebrow}
            onChange={(e) => setHero({ ...hero, eyebrow: e.target.value })}
            className="rounded-lg border border-border px-3 py-2 text-sm text-ink"
            maxLength={40}
          />
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-muted">
          Hero subtitle
          <input
            value={hero.subtitle}
            onChange={(e) => setHero({ ...hero, subtitle: e.target.value })}
            className="rounded-lg border border-border px-3 py-2 text-sm text-ink"
            maxLength={80}
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Background hex
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={hero.backgroundColor}
                onChange={(e) => setHero({ ...hero, backgroundColor: e.target.value })}
                className="h-9 w-11 cursor-pointer rounded border border-border"
              />
              <input
                value={hero.backgroundColor}
                onChange={(e) => setHero({ ...hero, backgroundColor: e.target.value })}
                className="flex-1 rounded-lg border border-border px-3 py-2 text-sm font-mono text-ink"
              />
            </div>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            Accent hex
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={hero.accentColor}
                onChange={(e) => setHero({ ...hero, accentColor: e.target.value })}
                className="h-9 w-11 cursor-pointer rounded border border-border"
              />
              <input
                value={hero.accentColor}
                onChange={(e) => setHero({ ...hero, accentColor: e.target.value })}
                className="flex-1 rounded-lg border border-border px-3 py-2 text-sm font-mono text-ink"
              />
            </div>
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={hero.enabled}
            onChange={(e) => setHero({ ...hero, enabled: e.target.checked })}
          />
          Show Deal Zone hero banner
        </label>

        <div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onSave(hero)}
            className="rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            {busy ? 'Saving…' : 'Save hero theme'}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium text-muted">Live preview</span>
        <div
          className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl px-6 py-10 text-center"
          style={{ backgroundColor: hero.backgroundColor }}
        >
          <span className="text-4xl font-black tracking-tight text-white">{hero.title}</span>
          <span
            className="-mt-2 text-3xl font-black tracking-tight"
            style={{ color: hero.accentColor }}
          >
            {hero.accentTitle}
          </span>
          {hero.subtitle && (
            <p className="mt-2 text-xs font-medium text-white/80">{hero.subtitle}</p>
          )}
        </div>
        <div className="rounded-xl border border-border bg-canvas/40 py-2.5 text-center text-sm font-bold" style={{ color: hero.backgroundColor }}>
          % &nbsp; {hero.eyebrow} &nbsp; %
        </div>
      </div>
    </div>
  );
}
