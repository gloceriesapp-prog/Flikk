'use client';

import Link from 'next/link';
import { CategoryNavigation } from '@/features/quick-categories/CategoryNavigation';
import { SweetsShortcutSetup } from '@/features/quick-categories/SweetsShortcutSetup';
import { missingQuickCategoryEntries, isFestivalQuickCategoryName, FESTIVAL_SHORTCUT_SETTINGS, SWEETS_SHORTCUT_SETUP } from '@/lib/homeQuickCategoryEntries';

// Home Categories — Home screen's own top tab row (All/Groceries/Fresh/
// Bakery/..., apps/customer/src/screens/home/components/CategoryTabs.tsx)
// and each tab's tile grid. Deliberately its own page, own tables
// (home_tabs/home_tab_tiles), own Storage bucket (home-tab-images) —
// completely separate from "Categories" (categories/category_sections/
// sub_categories) so editing one can never affect the other, per an
// explicit ask. Two-pane layout — left: the tab list itself (add/select/
// delete a tab); right: the selected tab's own tiles (add/edit/delete a
// tile) — so it's always visually obvious which tab you're editing tiles
// for, not a single flat list mixing tabs and tiles together.

import { useCallback, useEffect, useState } from 'react';
import { FestivalQuickCategorySettings } from '@/features/festival/FestivalQuickCategorySettings';
import { QuickCategoriesVisibility } from '@/components/home/QuickCategoriesVisibility';
import { QuickCategorySettings } from '@/components/home/QuickCategorySettings';
import { Check, ChevronDown, Pencil, Plus, Trash2 } from '@/components/icons';
import type { HomeTab, HomeTabBanner, HomeTabTile, HomeTabTileLinkType } from '@/lib/types';
import { fetchHomeTabBanners, fetchHomeTabs, fetchHomeTabTiles } from '@/lib/supabase/homeTabs';
import { fetchCategorySections } from '@/lib/supabase/categorySections';
import { fetchCategories } from '@/lib/supabase/categories';
import { fetchAllSubCategoryOptions } from '@/lib/supabase/subcategories';
import { fetchStores } from '@/lib/supabase/stores';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';

interface TileLink {
  linkType: HomeTabTileLinkType | null;
  linkId: string | null;
}
type LinkOptions = Record<HomeTabTileLinkType, { id: string; label: string }[]>;

const LINK_SELECT_CLASS =
  'min-w-0 rounded-xl border border-border bg-card px-2 py-1.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-ink/10';

// Where tapping a tile goes: a type select, then a target picker from the
// real categories/subcategories/stores lists.
function TileLinkPicker({ value, options, onChange }: { value: TileLink; options: LinkOptions; onChange: (next: TileLink) => void }) {
  return (
    <div className="flex w-full flex-col gap-1.5">
      <select
        aria-label="Tile opens"
        value={value.linkType ?? 'none'}
        onChange={(e) => {
          const linkType = e.target.value === 'none' ? null : (e.target.value as HomeTabTileLinkType);
          onChange({ linkType, linkId: null });
        }}
        className={LINK_SELECT_CLASS}
      >
        <option value="none">Opens nothing</option>
        <option value="category">Opens a category</option>
        <option value="subcategory">Opens a subcategory</option>
        <option value="store">Opens a store</option>
      </select>
      {value.linkType && (
        <select
          aria-label={`Pick ${value.linkType}`}
          value={value.linkId ?? ''}
          onChange={(e) => onChange({ linkType: value.linkType, linkId: e.target.value || null })}
          className={LINK_SELECT_CLASS}
        >
          <option value="">Select {value.linkType}…</option>
          {options[value.linkType].map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export default function HomeCategoriesPage() {
  const [tabs, setTabs] = useState<HomeTab[]>([]);
  const [selectedTabId, setSelectedTabId] = useState<string | null>(null);
  const [tiles, setTiles] = useState<HomeTabTile[]>([]);
  const [banners, setBanners] = useState<HomeTabBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [tilesLoading, setTilesLoading] = useState(false);
  const [bannersLoading, setBannersLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [newTabName, setNewTabName] = useState('');
  const [addingTab, setAddingTab] = useState(false);
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editingTabName, setEditingTabName] = useState('');

  const [newTileName, setNewTileName] = useState('');
  const [newTileImage, setNewTileImage] = useState<string | undefined>(undefined);
  const [addingTile, setAddingTile] = useState(false);
  const [editingTileId, setEditingTileId] = useState<string | null>(null);
  const [editingTileName, setEditingTileName] = useState('');
  const [newTileLink, setNewTileLink] = useState<TileLink>({ linkType: null, linkId: null });
  const [linkOptions, setLinkOptions] = useState<LinkOptions>({ category: [], subcategory: [], store: [] });

  const [newBannerImage, setNewBannerImage] = useState<string | undefined>(undefined);
  const [addingBanner, setAddingBanner] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [sections, setSections] = useState<{ id: string; name: string }[]>([]);

  const loadTabs = useCallback(async () => {
    setLoadError(null);
    try {
      const rows = await fetchHomeTabs();
      setTabs(rows);
      setSelectedTabId((current) => current ?? rows[0]?.id ?? null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load Home tabs.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadTiles = useCallback(async (tabId: string) => {
    setTilesLoading(true);
    try {
      setTiles(await fetchHomeTabTiles(tabId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load tiles.');
    } finally {
      setTilesLoading(false);
    }
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadTabs);
  }, [loadTabs]);

  useEffect(() => {
    Promise.all([fetchCategories(), fetchAllSubCategoryOptions(), fetchStores()])
      .then(([categories, subcategories, stores]) =>
        setLinkOptions({
          category: categories.map((c) => ({ id: c.id, label: c.name })),
          subcategory: subcategories,
          store: stores.map((st) => ({ id: st.id, label: st.name })),
        }),
      )
      .catch(() => setError('Could not load categories/stores for tile links.'));
  }, []);

  useEffect(() => {
    fetchCategorySections()
      .then((rows) => setSections(rows.map((row) => ({ id: row.id, name: row.name }))))
      .catch(() => setError('Could not load Categories-page sections.'));
  }, []);

  // Links a tab to a Categories-page section: the customer app then shows
  // that section's categories as tiles after this tab's own tiles, and keeps
  // them current as categories are added there.
  async function handleTabSectionChange(tab: HomeTab, sectionId: string | null) {
    setError(null);
    try {
      const res = await fetch(`/api/home-tabs/${tab.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tab.name, sortOrder: tab.sortOrder, isActive: tab.isActive, sectionId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Save failed.');
      }
      await loadTabs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not link the section — try again.');
    }
  }

  const loadBanners = useCallback(async (tabId: string) => {
    setBannersLoading(true);
    try {
      setBanners(await fetchHomeTabBanners(tabId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load banners.');
    } finally {
      setBannersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedTabId && !selectedTabId.startsWith('__')) Promise.resolve().then(() => loadTiles(selectedTabId));
    else Promise.resolve().then(() => setTiles([]));
  }, [selectedTabId, loadTiles]);

  useEffect(() => {
    if (selectedTabId && !selectedTabId.startsWith('__')) Promise.resolve().then(() => loadBanners(selectedTabId));
    else Promise.resolve().then(() => setBanners([]));
  }, [selectedTabId, loadBanners]);

  const missingShortcuts = missingQuickCategoryEntries(tabs);
  const selectedTab = tabs.find((t) => t.id === selectedTabId) ?? null;
  const isSweetsTab = selectedTab?.name.trim().toLowerCase() === 'sweets';

  async function handleAddTab() {
    const name = newTabName.trim();
    if (!name) return;

    setAddingTab(true);
    setError(null);
    try {
      const res = await fetch('/api/home-tabs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, sortOrder: tabs.length, isActive: true }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Add failed.');
      }
      const created: HomeTab = await res.json();
      setNewTabName('');
      await loadTabs();
      setSelectedTabId(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add tab — try again.');
    } finally {
      setAddingTab(false);
    }
  }

  async function handleRenameTab(tab: HomeTab) {
    const name = editingTabName.trim();
    if (!name) return;
    setError(null);
    try {
      const res = await fetch(`/api/home-tabs/${tab.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        // sortOrder/isActive sent too — the tabs PATCH defaults both (sort_order->0,
        // is_active->true) when omitted, so a name-only body would silently reset them.
        body: JSON.stringify({ name, sortOrder: tab.sortOrder, isActive: tab.isActive }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Rename failed.');
      }
      setEditingTabId(null);
      await loadTabs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename tab — try again.');
    }
  }

  // The tab's own card picture on the customer Home "Quick categories" grid
  // (home_tabs.image_url). null removes it; the app then shows just the name
  // (Grocery and the festival tab fall back to their built-in artwork).
  async function handleTabImageChange(tab: HomeTab, imageUrl: string | null) {
    setError(null);
    try {
      const res = await fetch(`/api/home-tabs/${tab.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tab.name, sortOrder: tab.sortOrder, isActive: tab.isActive, imageUrl }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Save failed.');
      }
      await loadTabs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the card image — try again.');
    }
  }

  // Order of the customer Home top row (after the fixed All tab). Swap the
  // two neighbours, then save 0..n-1 for every tab whose position changed.
  async function handleMoveTab(index: number, step: -1 | 1) {
    const target = index + step;
    if (target < 0 || target >= tabs.length) return;
    const next = [...tabs];
    [next[index], next[target]] = [next[target], next[index]];
    setTabs(next);
    setError(null);
    try {
      for (const [position, tab] of next.entries()) {
        if (tab.sortOrder === position) continue;
        const res = await fetch(`/api/home-tabs/${tab.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: tab.name, sortOrder: position, isActive: tab.isActive }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.error ?? 'Reorder failed.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the new order — try again.');
    } finally {
      await loadTabs();
    }
  }

  async function handleDeleteTab(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/home-tabs/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Delete failed.');
      }
      if (selectedTabId === id) setSelectedTabId(null);
      await loadTabs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete tab — try again.');
    }
  }

  async function handleAddTile() {
    const name = newTileName.trim();
    if (!name || !selectedTabId) return;

    setAddingTile(true);
    setError(null);
    try {
      const res = await fetch('/api/home-tab-tiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ homeTabId: selectedTabId, name, imageUrl: newTileImage, sortOrder: tiles.length, ...newTileLink }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Add failed.');
      }
      setNewTileName('');
      setNewTileImage(undefined);
      setNewTileLink({ linkType: null, linkId: null });
      await loadTiles(selectedTabId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add tile — try again.');
    } finally {
      setAddingTile(false);
    }
  }

  async function handleRenameTile(tile: HomeTabTile) {
    const name = editingTileName.trim();
    if (!name) return;
    setError(null);
    try {
      const res = await fetch(`/api/home-tab-tiles/${tile.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        // Only name + imageUrl — linkType isn't in the body, so the tile PATCH
        // leaves the existing link untouched (see its own note).
        body: JSON.stringify({ name, imageUrl: tile.imageUrl ?? null }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Rename failed.');
      }
      setEditingTileId(null);
      if (selectedTabId) await loadTiles(selectedTabId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename tile — try again.');
    }
  }

  async function handleTileImageChange(tile: HomeTabTile, imageUrl: string) {
    setError(null);
    try {
      const res = await fetch(`/api/home-tab-tiles/${tile.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tile.name, imageUrl }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Could not save photo.');
      }
      if (selectedTabId) await loadTiles(selectedTabId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save photo — try again.');
    }
  }

  async function handleTileLinkChange(tile: HomeTabTile, link: TileLink) {
    // Local-only until a target is picked; a half-picked link can't be saved.
    setTiles((prev) => prev.map((t) => (t.id === tile.id ? { ...t, ...link } : t)));
    if (link.linkType && !link.linkId) return;
    setError(null);
    try {
      const res = await fetch(`/api/home-tab-tiles/${tile.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tile.name, imageUrl: tile.imageUrl ?? null, ...link }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Could not save link.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save link — try again.');
      if (selectedTabId) await loadTiles(selectedTabId);
    }
  }

  async function handleDeleteTile(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/home-tab-tiles/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Delete failed.');
      }
      if (selectedTabId) await loadTiles(selectedTabId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete tile — try again.');
    }
  }

  async function handleAddBanner() {
    if (!newBannerImage || !selectedTabId) return;

    setAddingBanner(true);
    setError(null);
    try {
      const res = await fetch('/api/home-tab-banners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ homeTabId: selectedTabId, imageUrl: newBannerImage, sortOrder: banners.length }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Add failed.');
      }
      setNewBannerImage(undefined);
      await loadBanners(selectedTabId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add banner — try again.');
    } finally {
      setAddingBanner(false);
    }
  }

  async function handleDeleteBanner(id: string) {
    setError(null);
    try {
      const res = await fetch(`/api/home-tab-banners/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Delete failed.');
      }
      if (selectedTabId) await loadBanners(selectedTabId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete banner — try again.');
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <CategoryNavigation active="quick" />
      <div>
        <h1 className="page-title">Quick categories</h1>
        <p className="text-sm text-muted">
          Manage Home Quick categories, custom collections and the categories each card opens. Reuse catalogue sections below without duplicating products.
        </p>
      </div>

      <QuickCategoriesVisibility />

      {loadError && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-danger">
          {loadError} —{' '}
          <button type="button" onClick={loadTabs} className="underline">
            retry
          </button>
        </p>
      )}
      {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-danger">{error}</p>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        {/* Left pane — the tab list itself */}
        <div className="flex flex-col gap-3 card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Tabs</p>
          <p className="-mt-2 text-[11px] text-muted">Customer Home top row, in this order after All. Use the arrows to change the order; the picture is the card image set on each category.</p>

          <div className="flex flex-col gap-1.5">
            {loading && <p className="text-sm text-muted">Loading…</p>}
            {!loading && tabs.length === 0 && <p className="text-sm text-muted">No custom tabs yet. Built-in shortcuts are listed below.</p>}
            {!loading && (
              <a href="/app-content" className="flex items-center gap-2.5 rounded-2xl border border-dashed border-border px-3 py-2.5 text-left hover:bg-accent/60">
                <span className="h-8 w-8 shrink-0 rounded-lg border border-dashed border-border" aria-hidden="true" />
                <span className="flex-1 text-sm font-medium text-ink">All <span className="text-[11px] font-normal text-muted">— always first. Picture: App content → home.categoryTabs.allImageUrl</span></span>
              </a>
            )}
            {!loading && missingShortcuts.festival && <button type="button" onClick={() => setSelectedTabId(FESTIVAL_SHORTCUT_SETTINGS)}
              aria-pressed={selectedTabId === FESTIVAL_SHORTCUT_SETTINGS} className={`rounded-2xl border px-3 py-3 text-left ${selectedTabId === FESTIVAL_SHORTCUT_SETTINGS ? 'border-ink bg-accent' : 'border-border hover:bg-accent/60'}`}>
              <span className="block text-sm font-semibold text-ink">Christmas / Festival</span><span className="text-[11px] text-muted">Existing seasonal shortcut and logo</span>
            </button>}
            {tabs.map((tab, index) => (
              <div
                key={tab.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedTabId(tab.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedTabId(tab.id);
                }}
                className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left cursor-pointer ${
                  tab.id === selectedTabId ? 'border-ink bg-accent' : 'border-border hover:bg-accent/60'
                }`}
              >
                {editingTabId === tab.id ? (
                  <input
                    autoFocus
                    value={editingTabName}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setEditingTabName(e.target.value)}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleRenameTab(tab);
                      }
                      if (e.key === 'Escape') setEditingTabId(null);
                    }}
                    className="min-w-0 flex-1 rounded-lg border border-border bg-card px-2 py-1 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
                  />
                ) : (
                  <>
                    {tab.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={tab.imageUrl} alt="" className="h-8 w-8 shrink-0 rounded-lg bg-accent object-contain" />
                    ) : (
                      <span className="h-8 w-8 shrink-0 rounded-lg border border-dashed border-border" aria-hidden="true" />
                    )}
                    <span className="flex-1 truncate text-sm font-medium text-ink">{tab.name}</span>
                  </>
                )}
                {editingTabId === tab.id ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRenameTab(tab);
                    }}
                    className="text-muted hover:text-success"
                    aria-label={`Save ${tab.name}`}
                  >
                    <Check size={14} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingTabId(tab.id);
                      setEditingTabName(tab.name);
                    }}
                    className="text-muted hover:text-ink"
                    aria-label={`Rename ${tab.name}`}
                  >
                    <Pencil size={13} />
                  </button>
                )}
                <span className="flex flex-col">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleMoveTab(index, -1);
                    }}
                    className="text-muted hover:text-ink disabled:opacity-30"
                    aria-label={`Move ${tab.name} up`}
                  >
                    <ChevronDown size={13} className="rotate-180" />
                  </button>
                  <button
                    type="button"
                    disabled={index === tabs.length - 1}
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleMoveTab(index, 1);
                    }}
                    className="text-muted hover:text-ink disabled:opacity-30"
                    aria-label={`Move ${tab.name} down`}
                  >
                    <ChevronDown size={13} />
                  </button>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteTab(tab.id);
                  }}
                  className="text-muted hover:text-danger"
                  aria-label={`Delete ${tab.name}`}
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>

          {!loading && missingShortcuts.sweets && <button type="button" onClick={() => setSelectedTabId(SWEETS_SHORTCUT_SETUP)}
            aria-pressed={selectedTabId === SWEETS_SHORTCUT_SETUP} className={`rounded-2xl border px-3 py-3 text-left ${selectedTabId === SWEETS_SHORTCUT_SETUP ? 'border-ink bg-accent' : 'border-border hover:bg-accent/60'}`}>
            <span className="block text-sm font-semibold text-ink">Sweets</span><span className="text-[11px] text-muted">Built-in page · set up icon and banner</span>
          </button>}

          <div className="mt-1 flex flex-col gap-2 border-t border-border pt-3">
            <input
              value={newTabName}
              onChange={(e) => setNewTabName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTab();
                }
              }}
              placeholder="Custom Home category name"
              className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
            />
            <button
              type="button"
              onClick={handleAddTab}
              disabled={!newTabName.trim() || addingTab}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:bg-brand-strong"
            >
              <Plus size={14} />
              Add Home category
            </button>
            <Link href="/home-content?tab=festivals" className="rounded-xl border border-border bg-card px-3 py-2 text-center text-sm font-semibold text-ink">Edit Christmas sections &amp; header</Link>
          </div>
        </div>

        {/* Right pane — the selected tab's own tiles */}
        <div className="card p-5">
          {selectedTabId === FESTIVAL_SHORTCUT_SETTINGS ? <div>
            <FestivalQuickCategorySettings />
            <Link href="/home-content?tab=festivals" className="mt-4 inline-block text-sm font-semibold text-brand">Edit Christmas sections and header</Link>
          </div> : selectedTabId === SWEETS_SHORTCUT_SETUP ? <SweetsShortcutSetup sortOrder={tabs.length} onCreated={async tab => {
            await loadTabs(); setSelectedTabId(tab.id);
          }} /> : !selectedTab ? (
            <p className="py-10 text-center text-sm text-muted">Pick a tab on the left, or add one.</p>
          ) : (
            <>
              {isFestivalQuickCategoryName(selectedTab.name) ? <FestivalQuickCategorySettings key={selectedTab.id} /> : <div className="mb-6 flex flex-wrap items-center gap-4 rounded-2xl border border-border p-4">
                <ProductImageUpload
                  key={selectedTab.id}
                  imageUrl={selectedTab.imageUrl}
                  onChange={(imageUrl) => handleTabImageChange(selectedTab, imageUrl)}
                  bucket="home-tab-images"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">Card image for &quot;{selectedTab.name}&quot;</p>
                  <p className="mt-1 text-xs text-muted">
                    Shown on this tab&apos;s card in the Home screen&apos;s category grid. Click the box to upload a JPG, PNG or
                    WebP (up to 5 MB); a transparent PNG of the products looks best. Customers see it the next time their Home screen loads (within about 5 minutes).
                  </p>
                  {selectedTab.imageUrl && (
                    <button
                      type="button"
                      onClick={() => handleTabImageChange(selectedTab, null)}
                      className="mt-2 text-xs font-semibold text-danger hover:underline"
                    >
                      Remove image
                    </button>
                  )}
                </div>
              </div>}

              <div className="mb-5 rounded-2xl border border-border bg-card p-4">
                <p className="text-sm font-semibold text-ink">Sections and image ads</p>
                <p className="mt-1 text-xs text-muted">Add sections, multiple ads, choose their order and control visibility for this category. Choose “Open this Home category” as the destination below, then publish in the editor when ready.</p>
                <Link href={`/home-content?homeTab=${selectedTab.id}`} className="mt-3 inline-block rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white">Edit sections and ad placement</Link>
              </div>
              <QuickCategorySettings key={selectedTab.id} tab={selectedTab} categories={linkOptions.category} subcategories={linkOptions.subcategory}
                onSaved={updated => setTabs(current => current.map(tab => tab.id === updated.id ? updated : tab))} />

              <div className="mb-5 flex flex-col gap-1.5 rounded-2xl border border-border p-4">
                <label htmlFor="tab-section" className="text-sm font-medium text-ink">Show categories from a section</label>
                <select
                  id="tab-section"
                  value={selectedTab.sectionId ?? ''}
                  onChange={(e) => handleTabSectionChange(selectedTab, e.target.value || null)}
                  className="w-full max-w-sm rounded-xl border border-border bg-card px-3 py-2 text-sm text-ink"
                >
                  <option value="">None — only the tiles below</option>
                  {sections.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}
                </select>
                <p className="text-xs text-muted">
                  Every category in that section (Categories page) appears as a tile in this tab, after the tiles below, and
                  opens its products. New categories added to the section show up automatically.
                </p>
              </div>

              <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-muted">
                Tiles inside &quot;{selectedTab.name}&quot;
              </p>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {tilesLoading && <p className="col-span-full text-sm text-muted">Loading…</p>}
                {!tilesLoading && tiles.length === 0 && (
                  <p className="col-span-full text-sm text-muted">No tiles yet — add the first one below.</p>
                )}
                {tiles.map((tile) => (
                  <div key={tile.id} className="flex flex-col items-center gap-2 rounded-2xl border border-border p-3">
                    <div className="relative">
                      <ProductImageUpload
                        imageUrl={tile.imageUrl}
                        onChange={(imageUrl) => handleTileImageChange(tile, imageUrl)}
                        bucket="home-tab-images"
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteTile(tile.id)}
                        aria-label={`Remove ${tile.name}`}
                        className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted hover:text-danger"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    {editingTileId === tile.id ? (
                      <div className="flex w-full items-center gap-1">
                        <input
                          autoFocus
                          value={editingTileName}
                          onChange={(e) => setEditingTileName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleRenameTile(tile);
                            }
                            if (e.key === 'Escape') setEditingTileId(null);
                          }}
                          className="min-w-0 flex-1 rounded-lg border border-border bg-card px-2 py-1 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameTile(tile)}
                          aria-label={`Save ${tile.name}`}
                          className="text-muted hover:text-success"
                        >
                          <Check size={13} />
                        </button>
                      </div>
                    ) : (
                      <div className="flex w-full items-center justify-center gap-1">
                        <p className="truncate text-center text-xs font-medium text-ink" title={tile.name}>
                          {tile.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTileId(tile.id);
                            setEditingTileName(tile.name);
                          }}
                          aria-label={`Rename ${tile.name}`}
                          className="shrink-0 text-muted hover:text-ink"
                        >
                          <Pencil size={11} />
                        </button>
                      </div>
                    )}
                    <TileLinkPicker
                      value={{ linkType: tile.linkType, linkId: tile.linkId }}
                      options={linkOptions}
                      onChange={(link) => handleTileLinkChange(tile, link)}
                    />
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-end gap-3 border-t border-border pt-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-muted">Photo</span>
                  <ProductImageUpload imageUrl={newTileImage} onChange={(url) => setNewTileImage(url)} bucket="home-tab-images" />
                </div>
                <div className="flex flex-1 flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-muted">Title</span>
                  <input
                    value={newTileName}
                    onChange={(e) => setNewTileName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTile();
                      }
                    }}
                    placeholder="e.g. Fresh fruits"
                    className="rounded-xl border border-border bg-card px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
                  />
                </div>
                <div className="flex w-44 flex-col gap-1.5">
                  <span className="text-[11px] font-medium text-muted">Opens</span>
                  <TileLinkPicker value={newTileLink} options={linkOptions} onChange={setNewTileLink} />
                </div>
                <button
                  type="button"
                  onClick={handleAddTile}
                  disabled={!newTileName.trim() || addingTile || Boolean(newTileLink.linkType && !newTileLink.linkId)}
                  className="flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40 hover:bg-brand-strong"
                >
                  <Plus size={14} />
                  {addingTile ? 'Submitting…' : 'Submit'}
                </button>
              </div>
              <p className="mt-2 text-[11px] text-muted">Add a photo and title, then submit — both are saved together.</p>

              <div className="mt-8 border-t border-border pt-6">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted">
                  {isSweetsTab ? 'Sweets header banner image' : <>Ads &amp; posters inside &quot;{selectedTab.name}&quot;</>}
                </p>
                <p className="mb-4 text-[11px] text-muted">{isSweetsTab ? 'The first saved image fills the top of the Sweets page, above Sweet Delights. Use 1080 × 400 px artwork (2.7:1), including any text you want on the banner. The app adds the white zigzag edge. This is separate from the small Sweets tab icon. Remove the current first banner before submitting a replacement.' : 'Shown as a promo banner below the tiles on this tab, on the customer app.'}</p>

                <div className="flex flex-wrap gap-3">
                  {bannersLoading && <p className="text-sm text-muted">Loading…</p>}
                  {!bannersLoading && banners.length === 0 && <p className="text-sm text-muted">{isSweetsTab ? 'No Sweets header image yet — upload one below, then Submit.' : 'No banners yet — add one below.'}</p>}
                  {banners.map((banner) => (
                    <div key={banner.id} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={banner.imageUrl} alt="" className="h-24 w-40 rounded-2xl border border-border object-cover" />
                      <button
                        type="button"
                        onClick={() => handleDeleteBanner(banner.id)}
                        aria-label="Remove banner"
                        className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted hover:text-danger"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <ProductImageUpload imageUrl={newBannerImage} onChange={(url) => setNewBannerImage(url)} bucket="home-tab-banner-images" />
                  <button
                    type="button"
                    onClick={handleAddBanner}
                    disabled={!newBannerImage || addingBanner}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40 hover:bg-brand-strong"
                  >
                    <Plus size={14} />
                    {addingBanner ? 'Submitting…' : 'Submit'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
