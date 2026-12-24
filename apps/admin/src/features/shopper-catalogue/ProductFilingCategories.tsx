'use client';

// Categories — title (CategorySection) + name + photo for the customer
// app's own grouped Categories browse grid (apps/customer/src/components/
// CategorySections/): one title heading, several image+name category tiles
// underneath it, per an explicit ask. Real Supabase reads
// (lib/supabase/categories.ts + categorySections.ts, anon key, public RLS)
// — Add/Edit/title writes go through app/api/categories/* and
// app/api/category-sections/* (service-role, see those routes' own notes)
// and this page refetches both lists afterward rather than optimistically
// patching local state.

import Link from 'next/link';
import { CategoryNavigation } from '@/features/quick-categories/CategoryNavigation';
import { useCallback, useEffect, useState } from 'react';
import { Image as ImageIcon, Pencil, Plus } from '@/components/icons';
import type { Category, CategorySection, NewCategoryInput } from '@/lib/types';
import { fetchCategories } from '@/lib/supabase/categories';
import { fetchCategorySections } from '@/lib/supabase/categorySections';
import { AddCategoryModal } from '@/components/categories/AddCategoryModal';
import { EditCategoryModal } from '@/components/categories/EditCategoryModal';
import { fetchAllSubCategories, type SubCategory } from '@/lib/supabase/subcategories';
import { SubCategoryManager } from '@/components/categories/SubCategoryManager';
import { SectionTitlesBar } from '@/components/categories/SectionTitlesBar';

export default function ProductFilingCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [subCategories, setSubCategories] = useState<SubCategory[]>([]);
  const [sections, setSections] = useState<CategorySection[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);

  const loadData = useCallback(async () => {
    setLoadError(null);
    try {
      const [categoryList, sectionList, subCategoryList] = await Promise.all([fetchCategories(), fetchCategorySections(), fetchAllSubCategories()]);
      setSubCategories(subCategoryList);
      setCategories(categoryList);
      setSections(sectionList);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load categories from Supabase.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Deferred to a microtask — see inventory/page.tsx's own note on why
    // (react-hooks/set-state-in-effect: loadData's first line is a setState
    // call).
    Promise.resolve().then(loadData);
  }, [loadData]);

  // Title actions: one request shape, the server's error message on failure,
  // then a reload so titles and the grouped grid stay in step.
  async function sectionRequest(url: string, init: RequestInit, fallback: string) {
    const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? fallback);
    }
    await loadData();
  }

  const handleAddSection = (name: string) =>
    sectionRequest('/api/category-sections', { method: 'POST', body: JSON.stringify({ name, sortOrder: sections.length }) }, 'Add failed.');
  const handleRenameSection = (id: string, name: string) =>
    sectionRequest(`/api/category-sections/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }, 'Rename failed.');
  const handleToggleSectionHome = (id: string, showOnHome: boolean) =>
    sectionRequest(`/api/category-sections/${id}`, { method: 'PATCH', body: JSON.stringify({ showOnHome }) }, 'Could not update the title.');
  const handleDeleteSection = (id: string) =>
    sectionRequest(`/api/category-sections/${id}`, { method: 'DELETE' }, 'Delete failed.');

  async function handleAdd(newCategory: NewCategoryInput) {
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newCategory),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? 'Add failed.');
    }
    await loadData();
    setAdding(false);
  }

  async function handleSave(updated: Category) {
    const res = await fetch(`/api/categories/${updated.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? 'Save failed.');
    }
    await loadData();
    setEditing(null);
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? 'Delete failed.');
    }
    await loadData();
    setEditing(null);
  }

  // Grouped the same way categorySectionsRouter groups them for the
  // customer app — one title, then every category under it, in section
  // order. Untitled categories (sectionId unset, e.g. its title was
  // deleted) get their own trailing "No title" group so they're still
  // visible and editable here rather than silently vanishing from the list.
  const untitled = categories.filter((c) => !sections.some((s) => s.id === c.sectionId));
  const categoryCounts: Record<string, number> = {};
  for (const c of categories) if (c.sectionId) categoryCounts[c.sectionId] = (categoryCounts[c.sectionId] ?? 0) + 1;
  const groups = [
    ...sections.map((section) => ({ section, items: categories.filter((c) => c.sectionId === section.id) })),
    ...(untitled.length > 0 ? [{ section: null, items: untitled }] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <CategoryNavigation active="catalogue" />
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="page-title">Categories</h1>
          <Link href="/popular-brands" className="mt-2 inline-flex text-sm font-semibold text-brand underline">Manage popular brands</Link>
          <p className="text-sm text-muted">
            {loading ? 'Loading…' : `${categories.length} categories across ${sections.length} titles.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAdding(true)}
          disabled={loading}
          className="flex shrink-0 items-center gap-1.5 rounded-[10px] bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40 hover:bg-brand-strong"
        >
          <Plus size={15} />
          Add category
        </button>
      </div>

      {loadError && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-danger">
          {loadError} —{' '}
          <button type="button" onClick={loadData} className="underline">
            retry
          </button>
        </p>
      )}

      <SectionTitlesBar
        sections={sections}
        categoryCounts={categoryCounts}
        onAdd={handleAddSection}
        onRename={handleRenameSection}
        onToggleHome={handleToggleSectionHome}
        onDelete={handleDeleteSection}
      />

      {groups.map((group) => (
        <div key={group.section?.id ?? 'untitled'} className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-ink-soft">{group.section?.name ?? 'No title'}</h2>
          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            {group.items.map((category) => (
              <article key={category.id} className="card min-w-0 p-4">
                <div className="mb-4 flex items-center gap-3 border-b border-border pb-4">
                  {category.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={category.imageUrl} alt="" className="h-14 w-14 shrink-0 rounded-2xl bg-accent object-contain" />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent">
                      <ImageIcon size={22} className="text-muted" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-ink">{category.name}</h3>
                    <span className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${category.showOnHome ? 'bg-brand-soft text-brand' : 'bg-accent text-muted'}`}>
                      {category.showOnHome ? 'On Home' : 'Not on Home'}
                    </span>
                  </div>
                  <button type="button" onClick={() => setEditing(category)}
                    aria-label={`Edit ${category.name}`}
                    className="flex shrink-0 items-center gap-1 rounded-xl border border-border px-3 py-2 text-xs font-medium text-ink hover:bg-accent">
                    <Pencil size={13} /> Edit
                  </button>
                </div>
                <SubCategoryManager categoryId={category.id} categoryName={category.name}
                  subCategories={subCategories.filter((row) => row.categoryId === category.id)}
                  onChange={(rows) => setSubCategories((current) => [
                    ...current.filter((row) => row.categoryId !== category.id), ...rows,
                  ])} />
              </article>
            ))}
          </div>
        </div>
      ))}

      {!loading && categories.length === 0 && (
        <p className="card py-8 text-center text-sm text-muted">
          No categories yet — add a title above, then add the first category.
        </p>
      )}

      {adding && (
        <AddCategoryModal sections={sections} nextSortOrder={categories.length} onClose={() => setAdding(false)} onAdd={handleAdd} />
      )}
      {editing && (
        <EditCategoryModal
          category={editing}
          sections={sections}
          onClose={() => { setEditing(null); void loadData(); }}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
