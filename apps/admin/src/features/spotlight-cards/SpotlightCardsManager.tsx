'use client';

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from '@/components/icons';
import {
  DEFAULT_SPOTLIGHT_PRESETS,
  MAX_SPOTLIGHT_CARDS,
  SPOTLIGHT_TITLE_MAX,
  type SpotlightCard,
} from '../../../../../packages/home-content/spotlightCards.js';
import { fetchSpotlightCardsAdmin, saveSpotlightCardsAdmin } from './api';
import { SpotlightCardEditorModal } from './SpotlightCardEditorModal';
import { SpotlightCardPreview } from './SpotlightCardPreview';
import type { SpotlightCardsAdminResponse, SpotlightCategoryOption } from './types';

type Destinations = Pick<SpotlightCardsAdminResponse, 'subcategories' | 'tabs' | 'sections'>;

function makeBlankCard(index: number): SpotlightCard {
  const preset = DEFAULT_SPOTLIGHT_PRESETS[index % DEFAULT_SPOTLIGHT_PRESETS.length]!;
  return {
    id: `card-${Date.now().toString(36)}-${index}`,
    title: '',
    imageUrl: '',
    bgFrom: preset.bgFrom,
    bgTo: preset.bgTo,
    textTheme: preset.textTheme,
    imageFit: 'contain',
    showOverlay: true,
    targetType: 'category',
    targetId: '',
    targetLabel: '',
    enabled: true,
  };
}

function destinationName(card: SpotlightCard, categories: SpotlightCategoryOption[], to: Destinations): string {
  switch (card.targetType) {
    case 'category': return categories.find((c) => c.id === card.targetId)?.name ?? 'Category';
    case 'subcategory': return to.subcategories.find((s) => s.id === card.targetId)?.label ?? 'Subcategory';
    case 'home_tab': return `${to.tabs.find((t) => t.id === card.targetId)?.name ?? 'Quick'} tab`;
    case 'home_section': return `${to.sections.find((s) => s.key === card.targetId)?.title ?? 'Section'} products`;
    case 'deal_zone': return 'Deal Zone';
    case 'search': return 'Search';
    default: return 'Stores tab';
  }
}

export function SpotlightCardsManager() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [cards, setCards] = useState<SpotlightCard[]>([]);
  const [categories, setCategories] = useState<SpotlightCategoryOption[]>([]);
  const [destinations, setDestinations] = useState<Destinations>({ subcategories: [], tabs: [], sections: [] });
  const [heading, setHeading] = useState('');
  const [revision, setRevision] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ card: SpotlightCard; index: number | null } | null>(null);

  useEffect(() => {
    let active = true;
    fetchSpotlightCardsAdmin()
      .then((data) => {
        if (!active) return;
        setConfigured(data.configured);
        setEnabled(data.enabled);
        setCards(data.cards);
        setCategories(data.categories);
        setDestinations({ subcategories: data.subcategories, tabs: data.tabs, sections: data.sections });
        setHeading(data.heading);
        setRevision(data.updatedAt);
        setDirty(false);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not load spotlight cards.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function markChanged(nextCards: SpotlightCard[], nextEnabled = enabled) {
    setCards(nextCards);
    setEnabled(nextEnabled);
    setDirty(true);
    setNotice(null);
    setError(null);
  }

  function moveCard(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= cards.length) return;
    const next = [...cards];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved!);
    markChanged(next);
  }

  function removeCard(index: number) {
    markChanged(cards.filter((_, i) => i !== index));
  }

  function seedFromCategories() {
    const picks = categories.filter((cat) => cat.imageUrl).slice(0, 6);
    if (!picks.length) {
      setError('No active categories have photos yet. Add a card manually instead.');
      return;
    }
    const next = picks.map((cat, index) => {
      const preset = DEFAULT_SPOTLIGHT_PRESETS[index % DEFAULT_SPOTLIGHT_PRESETS.length]!;
      return {
        id: `cat-${cat.id.slice(0, 8)}`,
        title: cat.name.slice(0, 40),
        imageUrl: cat.imageUrl!,
        bgFrom: preset.bgFrom,
        bgTo: preset.bgTo,
        textTheme: preset.textTheme,
        imageFit: 'contain' as const,
        showOverlay: true,
        targetType: 'category' as const,
        targetId: cat.id,
        targetLabel: cat.name,
        enabled: true,
      };
    });
    markChanged(next, true);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const saved = await saveSpotlightCardsAdmin({ enabled, heading, cards }, revision);
      setConfigured(true);
      setEnabled(saved.enabled);
      setCards(saved.cards);
      setHeading(saved.heading);
      setRevision(saved.updatedAt);
      setDirty(false);
      setNotice('Saved. The customer app updates automatically within a minute.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save spotlight cards.');
    } finally {
      setSaving(false);
    }
  }

  const visiblePreview = cards.filter((c) => c.enabled);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Spotlight cards</h1>
          <p className="mt-1 text-sm text-muted">
            Curate the horizontal 108×142pt card row on the Home screen. Uploads go directly to R2.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs font-medium text-ink">
            <input
              type="checkbox"
              checked={enabled}
              disabled={loading || saving}
              onChange={(e) => markChanged(cards, e.target.checked)}
            />
            Show row on Home
          </label>
          <button
            type="button"
            disabled={loading || cards.length >= MAX_SPOTLIGHT_CARDS}
            onClick={() => setEditing({ card: makeBlankCard(cards.length), index: null })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-black/5 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add card
          </button>
          <button
            type="button"
            disabled={loading || saving || !dirty}
            onClick={() => void handleSave()}
            className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>
      ) : null}

      <label className="flex flex-col gap-1.5 rounded-2xl border border-border bg-white p-5 text-xs font-medium text-ink">
        Row title (optional, shown centred above the cards)
        <input type="text" maxLength={SPOTLIGHT_TITLE_MAX} value={heading} disabled={loading} placeholder="e.g. Shop by store"
          onChange={(e) => { setHeading(e.target.value); setDirty(true); setNotice(null); }}
          className="max-w-sm rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink" />
      </label>

      <section className="rounded-2xl border border-border bg-white p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">Mobile preview (108×142pt)</h2>
          <span className="text-xs text-muted">
            {!configured && cards.length === 0
              ? 'Fallback active: showing live Home categories until you save custom cards'
              : `${visiblePreview.length} visible · ${cards.length}/${MAX_SPOTLIGHT_CARDS} total`}
          </span>
        </div>
        {loading ? (
          <div className="flex gap-[10px] overflow-hidden">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="h-[142px] w-[108px] shrink-0 animate-pulse rounded-[16px] bg-black/5" />
            ))}
          </div>
        ) : !enabled ? (
          <p className="py-6 text-center text-sm text-muted">Row is hidden on Home. Turn on “Show row on Home” to display cards.</p>
        ) : visiblePreview.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <p className="text-sm text-muted">
              No custom spotlight cards yet. Until you add and save cards, shoppers see the automatic live category row.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={seedFromCategories}
                className="rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-semibold text-ink transition hover:bg-black/5"
              >
                Import from live categories
              </button>
              <button
                type="button"
                onClick={() => setEditing({ card: makeBlankCard(0), index: null })}
                className="rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-90"
              >
                Create first card
              </button>
            </div>
          </div>
        ) : (
          <div>
            {heading.trim() ? <p className="mb-3 text-center text-base font-extrabold text-ink">{heading}</p> : null}
            <div className="flex gap-[10px] overflow-x-auto pb-1">
              {visiblePreview.map((card) => (
                <SpotlightCardPreview key={card.id} card={card} />
              ))}
            </div>
          </div>
        )}
      </section>

      {!loading && cards.length > 0 ? (
        <section className="overflow-hidden rounded-2xl border border-border bg-white">
          <div className="border-b border-border px-5 py-3.5">
            <h2 className="text-sm font-semibold text-ink">Cards order</h2>
          </div>
          <ul className="divide-y divide-border">
            {cards.map((card, index) => {
              const opens = destinationName(card, categories, destinations);
              return (
                <li key={card.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                  <div className="scale-[0.58] origin-left -mr-[44px] -my-[28px]">
                    <SpotlightCardPreview card={card} muted={!card.enabled} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{card.title}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      Opens {opens} · {card.imageFit === 'cover' ? 'Full-bleed poster' : 'Bottom cutout'}
                      {!card.enabled ? ' · Hidden' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveCard(index, -1)}
                      aria-label="Move up"
                      className="rounded-lg border border-border p-1.5 text-muted transition hover:bg-black/5 hover:text-ink disabled:opacity-35"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === cards.length - 1}
                      onClick={() => moveCard(index, 1)}
                      aria-label="Move down"
                      className="rounded-lg border border-border p-1.5 text-muted transition hover:bg-black/5 hover:text-ink disabled:opacity-35"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing({ card, index })}
                      aria-label="Edit card"
                      className="rounded-lg border border-border p-1.5 text-muted transition hover:bg-black/5 hover:text-ink"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeCard(index)}
                      aria-label="Delete card"
                      className="rounded-lg border border-border p-1.5 text-red-600 transition hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {editing ? (
        <SpotlightCardEditorModal
          initial={editing.card}
          isNew={editing.index === null}
          categories={categories}
          destinations={destinations}
          onClose={() => setEditing(null)}
          onConfirm={(updated) => {
            if (editing.index === null) {
              markChanged([...cards, updated]);
            } else {
              markChanged(cards.map((c, i) => (i === editing.index ? updated : c)));
            }
            setEditing(null);
          }}
        />
      ) : null}
    </div>
  );
}
