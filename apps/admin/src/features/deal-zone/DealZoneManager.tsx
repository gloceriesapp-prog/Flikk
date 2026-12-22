'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  createDealZoneSection,
  deleteDealZoneSection,
  fetchDealZoneAdmin,
  saveDealZoneCoins,
  saveDealZoneHero,
  saveSectionProducts,
  updateDealZoneSections,
} from './api';
import { HeroEditor } from './HeroEditor';
import { OfferCoinsEditor } from './OfferCoinsEditor';
import { ProductPickerPanel } from './ProductPickerPanel';
import { SectionEditorModal } from './SectionEditorModal';
import type { DealZoneAdminResponse, DealZoneCoinDTO, DealZoneProductItem, DealZoneSectionDTO } from './types';
import type { DealZoneHeroConfig } from '../../../../../packages/home-content/dealZone.js';

type Tab = 'sections' | 'coins' | 'hero';

export function DealZoneManager() {
  const [data, setData] = useState<DealZoneAdminResponse | null>(null);
  const [tab, setTab] = useState<Tab>('sections');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<DealZoneSectionDTO | null | 'new'>(null);
  const [pickingFor, setPickingFor] = useState<DealZoneSectionDTO | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const next = await fetchDealZoneAdmin();
      setData(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Deal Zone.');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function runAction(label: string, fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      await load();
      setNotice(label);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function saveSection(draft: Omit<DealZoneSectionDTO, 'id' | 'items'>, id?: string) {
    await runAction(id ? 'Section updated.' : 'Section created.', async () => {
      if (id) {
        await updateDealZoneSections([{ id, ...draft }]);
      } else {
        await createDealZoneSection(draft);
      }
      setEditing(null);
    });
  }

  async function moveSection(index: number, delta: -1 | 1) {
    if (!data || data.pending) return;
    const next = index + delta;
    if (next < 0 || next >= data.sections.length) return;
    const copy = [...data.sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(next, 0, moved);
    await runAction('Order saved.', () =>
      updateDealZoneSections(copy.map((s, idx) => ({
        id: s.id,
        slug: s.slug,
        title: s.title,
        subtitle: s.subtitle,
        kind: s.kind,
        ruleType: s.ruleType,
        ruleValue: s.ruleValue,
        highlightPrice: s.highlightPrice,
        badgeLabel: s.badgeLabel,
        enabled: s.enabled,
        sortIndex: idx,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
      }))),
    );
  }

  async function saveProducts(sectionId: string, items: DealZoneProductItem[]) {
    await runAction('Curated products saved.', async () => {
      await saveSectionProducts(sectionId, items);
      setPickingFor(null);
    });
  }

  async function saveCoins(coins: DealZoneCoinDTO[]) {
    await runAction('Offer coins saved.', () => saveDealZoneCoins(coins));
  }

  async function saveHero(hero: DealZoneHeroConfig) {
    await runAction('Hero theme saved.', () => saveDealZoneHero(hero));
  }

  if (!data) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="page-title">Deal Zone</h1>
        {error ? <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : <p className="text-sm text-muted">Loading Deal Zone…</p>}
      </div>
    );
  }

  const rails = data.sections.filter((s) => s.kind === 'rail');
  const gridTabs = data.sections.filter((s) => s.kind === 'grid_tab');

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="mr-auto">
          <h1 className="page-title">Deal Zone</h1>
          <p className="text-sm text-muted">
            Curate the Noon-style Deal Zone page: hero banner, horizontal rails, offer coins, and sticky 3-column grid tabs.
          </p>
        </div>
        {tab === 'sections' && (
          <button
            type="button"
            disabled={busy || data.pending}
            onClick={() => setEditing('new')}
            className="rounded-[10px] bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            + New section
          </button>
        )}
      </div>

      {data.pending && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Showing shipped defaults. Apply migration <code className="font-mono">20261222123000_deal_zone.sql</code> to save custom rails, pinned products, and coins. The hero theme can be saved immediately.
        </div>
      )}
      {error && <p className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
      {notice && <p className="rounded-xl bg-success/10 px-4 py-3 text-sm text-success">{notice}</p>}

      <div role="tablist" className="flex gap-1 border-b border-border">
        {([
          ['sections', `Rails & Grid Tabs (${data.sections.length})`],
          ['coins', `Offer Coins (${data.coins.length})`],
          ['hero', 'Hero & Theme'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${tab === key ? 'border-brand text-ink' : 'border-transparent text-muted hover:text-ink'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'sections' && (
        <div className="flex flex-col gap-5">
          {[
            { heading: 'Horizontal rails (above Offer Zone)', list: rails },
            { heading: 'Sticky grid tabs (3-column product grid)', list: gridTabs },
          ].map(({ heading, list }) => (
            <div key={heading} className="card flex flex-col gap-3 p-4">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">{heading}</h2>
              {list.length === 0 && <p className="text-sm text-muted">No sections configured yet.</p>}
              {list.map((section) => {
                const overallIndex = data.sections.findIndex((s) => s.id === section.id);
                return (
                  <div key={section.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink">{section.title}</span>
                        <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
                          {section.ruleType === 'manual' ? 'Manual' : section.ruleType === 'max_price' ? `≤ ₹${section.ruleValue}` : `≥ ${section.ruleValue}% off`}
                        </span>
                        {section.highlightPrice && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">Yellow price</span>
                        )}
                        {!section.enabled && (
                          <span className="rounded-full bg-danger/10 px-2 py-0.5 text-[11px] font-semibold text-danger">Hidden</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {section.subtitle || 'No subtitle'} · {section.items.length} curated item{section.items.length === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button type="button" disabled={data.pending || busy} onClick={() => void moveSection(overallIndex, -1)} className="rounded-lg border border-border px-2 py-1 text-xs disabled:opacity-40">↑</button>
                      <button type="button" disabled={data.pending || busy} onClick={() => void moveSection(overallIndex, 1)} className="rounded-lg border border-border px-2 py-1 text-xs disabled:opacity-40">↓</button>
                      <button type="button" disabled={data.pending || busy} onClick={() => setPickingFor(section)} className="rounded-lg bg-brand/10 px-3 py-1 text-xs font-semibold text-brand disabled:opacity-40">
                        Products ({section.items.length})
                      </button>
                      <button type="button" disabled={data.pending || busy} onClick={() => setEditing(section)} className="rounded-lg border border-border px-3 py-1 text-xs font-medium text-ink disabled:opacity-40">Edit</button>
                      <button
                        type="button"
                        disabled={data.pending || busy}
                        onClick={() => void runAction('Section deleted.', () => deleteDealZoneSection(section.id))}
                        className="rounded-lg border border-danger/30 px-2.5 py-1 text-xs font-medium text-danger disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {tab === 'coins' && (
        <div className="card p-5">
          <OfferCoinsEditor initialCoins={data.coins} sections={data.sections} busy={busy} disabled={data.pending} onSave={saveCoins} />
        </div>
      )}

      {tab === 'hero' && (
        <div className="card p-5">
          <HeroEditor initial={data.hero} busy={busy} onSave={saveHero} />
        </div>
      )}

      {editing && (
        <SectionEditorModal
          initial={editing === 'new' ? null : editing}
          nextSortIndex={data.sections.length}
          busy={busy}
          onSave={saveSection}
          onClose={() => setEditing(null)}
        />
      )}

      {pickingFor && (
        <ProductPickerPanel
          section={pickingFor}
          busy={busy}
          disabled={data.pending}
          onSave={saveProducts}
          onClose={() => setPickingFor(null)}
        />
      )}
    </div>
  );
}
