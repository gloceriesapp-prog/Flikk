'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FestivalHeaderSettings } from '@/features/festival/FestivalHeaderSettings';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { BlockList } from '../page-builder/BlockList';
import { CardRowBlockEditor } from '../page-builder/CardRowBlockEditor';
import { pageBlocks, sectionsInBlockOrder, type PageBlock } from '../page-builder/blocks';
import { usePageLayout } from '../page-builder/usePageLayout';
import { newCard } from '../category-cards/rows';
import {
  addMissingFestivalSections,
  addMissingPremiumSections,
  withChristmasCards,
  createFestivalSections,
  TAB_KEYS,
  DEFAULT_FRESH_TABS,
  FRESH_CHOICES,
  freshTabTitle,
  validateContent,
  type HomeContentDocument,
  type HomeContentKey,
  type HomeContentRecord,
} from '@/lib/homeContent';
import { useAdminRealtime } from '@/lib/realtime/useAdminRealtime';
import { Field, inputClass, Toggle } from './Fields';
import { PremiumLayoutPreview } from './PremiumLayoutPreview';
import { SectionEditor } from './SectionEditor';
import { missingReferenceSummary, parseMissingReferences, removeMissingReferences, type MissingReferences } from './missingReferences';
import { SectionComposer } from './SectionComposer';
import { insertContentSection } from './sectionInsertion';

const LABELS = { grocery: 'Grocery', fresh: 'Fruit & Veg', regional: 'Udupi / Regional', festivals: 'Festivals', meat: 'Meat' };
const CARD_BLOCKS = [
  { label: 'Category cards', row: { layout: 'tall' as const, seconds: 0 } },
  { label: 'Spotlight cards', row: { layout: 'tall' as const, seconds: 0, look: 'spotlight' as const } },
  { label: 'Sliding banners', row: { layout: 'wide' as const, seconds: 3 } },
];
type HistoryEntry = { revision: number; changed_at: string; content: HomeContentDocument };
export function HomeContentEditor({ initialTab = 'grocery' }: { initialTab?: HomeContentKey }) {
  const [tab, setTab] = useState<HomeContentKey>(initialTab);
  const [homeTabs, setHomeTabs] = useState<{ id: string; key: HomeContentKey; title: string }[]>([]);
  const [tabListError, setTabListError] = useState('');
  useEffect(() => {
    let active = true;
    fetch('/api/home-content', { cache: 'no-store' }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (active) setHomeTabs(data);
    }).catch(() => { if (active) setTabListError('Could not load newly added categories. Refresh to try again.'); });
    return () => { active = false; };
  }, []);
  const [festivalName, setFestivalName] = useState('Christmas');
  const tabOptions = [...TAB_KEYS.map(key => ({ key, title: key === 'festivals' ? festivalName : LABELS[key] })), ...homeTabs.filter(item => item.key.startsWith('custom-'))];
  // The app files card rows and block order under the Quick category's own id.
  const screenId = tab.startsWith('custom-') ? tab.slice(7) : homeTabs.find(item => item.key === tab)?.id ?? '';
  const page = usePageLayout(screenId);
  const [record, setRecord] = useState<HomeContentRecord | null>(null);
  const [draft, setDraft] = useState<HomeContentDocument | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [missingReferences, setMissingReferences] = useState<MissingReferences | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [liveRevision, setLiveRevision] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const contentDirty = Boolean(
    draft && record && JSON.stringify(draft) !== JSON.stringify(record.content),
  );
  const dirty = contentDirty || page.dirty;
  const state = useRef({ dirty, record, tab, repairNeeded: false });
  useEffect(() => {
    state.current = { dirty, record, tab, repairNeeded: missingReferences !== null };
  }, [dirty, record, tab, missingReferences]);
  const mounted = useRef(true);
  const requestId = useRef(0);
  const load = useCallback(
    async (replace = false) => {
      const id = ++requestId.current;
      try {
        const response = await fetch(`/api/home-content/${tab}`, { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (!mounted.current || id !== requestId.current || state.current.tab !== tab) return;
        // Never roll back a newer successful save with a late GET response.
        if (state.current.record?.tabKey === tab && data.revision < state.current.record.revision)
          return;
        setLiveRevision(data.revision);
        if (replace || (!state.current.dirty && !state.current.repairNeeded)) {
          setRecord(data);
          setDraft(tab === 'festivals' ? { ...data.content, sections: withChristmasCards(data.content.sections) } : data.content);
          setSelectedId((old) =>
            data.content.sections.some((section: { id: string }) => section.id === old)
              ? old
              : (data.content.sections[0]?.id ?? ''),
          );
          setError('');
          setMissingReferences(null);
        }
      } catch (err) {
        if (mounted.current && id === requestId.current)
          setError(err instanceof Error ? err.message : 'Could not load Home content.');
      } finally {
        if (mounted.current && id === requestId.current) setLoading(false);
      }
    },
    [tab],
  );
  const { connected } = useAdminRealtime(() => void load());
  useEffect(() => {
    mounted.current = true;
    void Promise.resolve().then(() => load(true));
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 20_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (state.current.dirty) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);
  async function publish() {
    if (!record || !draft) return;
    if (!contentDirty) return publishLayout('');
    setError('');
    setMessage('');
    setMissingReferences(null);
    let content: HomeContentDocument;
    try {
      content = validateContent(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check your content.');
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(`/api/home-content/${tab}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: record.revision, content }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) setLiveRevision(record.revision + 1);
        if (data.code === 'CATALOGUE_REFERENCES_MISSING') setMissingReferences(parseMissingReferences(data.missingReferences));
        throw new Error(data.error);
      }
      ++requestId.current;
      setRecord(data);
      setDraft(data.content);
      setLiveRevision(data.revision);
      setHistory([]);
      const done = `Published version ${data.revision}. ${data.repairedReferences ? 'Removed unavailable selections from the previous saved version; valid products were preserved. ' : ''}Customer devices receive the update automatically.`;
      setMessage(done);
      if (page.dirty) await publishLayout(done);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish.');
    } finally {
      setSaving(false);
    }
  }
  async function publishLayout(done: string) {
    setError('');
    setSaving(true);
    try {
      await page.save();
      setMessage(done || 'Saved the cards and block order. The app updates within a minute.');
    } catch (err) {
      setError(`${done ? 'Sections published, but the cards and block order were not saved. ' : ''}${err instanceof Error ? err.message : 'Could not save.'}`);
    } finally {
      setSaving(false);
    }
  }
  async function loadHistory() {
    try {
      const response = await fetch(`/api/home-content/${tab}?history=1`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (!mounted.current || state.current.tab !== tab) return;
      setHistory(data);
    } catch (err) {
      if (mounted.current && state.current.tab === tab)
        setError(err instanceof Error ? err.message : 'Could not load history.');
    }
  }
  const blocks = draft ? pageBlocks(tab, draft.sections, page.rows, page.layout) : [];
  const setSections = (sections: HomeContentDocument['sections']) => setDraft(current => current && { ...current, sections });
  function moveBlock(index: number, delta: number) {
    if (!draft) return;
    const next = [...blocks];
    [next[index], next[index + delta]] = [next[index + delta]!, next[index]!];
    if (screenId) page.update({ layout: { ...page.layout, order: next.map(block => block.id) } });
    setSections(sectionsInBlockOrder(draft.sections, next));
  }
  function moveChild(block: PageBlock, index: number, delta: number) {
    if (!draft) return;
    const first = block.children![index]!.id;
    const second = block.children![index + delta]!.id;
    setSections(draft.sections.map(item => draft.sections.find(other => other.id === (item.id === first ? second : item.id === second ? first : item.id))!));
  }
  const toggleSection = (id: string, enabled: boolean) => draft && setSections(draft.sections.map(item => item.id === id ? { ...item, enabled } : item));
  function toggleBlock(block: PageBlock, visible: boolean) {
    if (block.section) return void toggleSection(block.section.id, visible);
    if (block.row) return updateRow(block.row.id, { enabled: visible });
    const hidden = page.layout.hidden.filter(id => id !== block.id);
    page.update({ layout: { ...page.layout, hidden: visible ? hidden : [...hidden, block.id] } });
  }
  const updateRow = (id: string, next: Partial<(typeof page.rows)[number]>) => page.update({ rows: page.rows.map(row => row.id === id ? { ...row, ...next } : row) });
  function addRow(row: (typeof CARD_BLOCKS)[number]['row']) {
    const id = `block-${crypto.randomUUID().slice(0, 8)}`;
    page.update({ rows: [...page.rows, { ...row, id, enabled: true, order: page.rows.length, screen: screenId, placement: 'bottom', cards: [newCard()] }] });
    setSelectedId(`sliding-banners-${id}`);
  }
  function removeBlock(id: string) {
    const row = blocks.find(block => block.id === id)?.row;
    if (row) page.update({ rows: page.rows.filter(item => item.id !== row.id) });
    else if (draft) setSections(draft.sections.filter(section => section.id !== id));
  }
  const selected = draft?.sections.find((section) => section.id === selectedId);
  const selectedBlock = blocks.find(block => block.id === selectedId);
  const conflict = Boolean(record && liveRevision > record.revision);
  const missingSummary = draft && missingReferences ? missingReferenceSummary(draft, missingReferences) : [];
  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="page-title">Page builder</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            Build each Quick category page from blocks: product sections, category cards, spotlight cards, banners and the header image.
            Move blocks up or down, hide them, then publish. Newly added Quick categories appear here too.
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${connected ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
        >
          {connected ? 'Live sync connected' : 'Reconnecting · periodic sync active'}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {tabOptions.map(({ key, title }) => (
          <button
            type="button"
            key={key}
            disabled={saving || (dirty && key !== tab)}
            onClick={() => {
              if (key === tab) return;
              ++requestId.current;
              state.current = { dirty: false, record: null, tab: key, repairNeeded: false };
              setRecord(null);
              setDraft(null);
              setLoading(true);
              setHistory([]);
              setMessage('');
              setTab(key);
            }}
            className={`rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-40 ${tab === key ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}
          >
            {title}
          </button>
        ))}
      </div>
      {tabListError && <p role="alert" className="text-sm text-red-700">{tabListError}</p>}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <p>{error}</p>
          {missingReferences && missingSummary.length > 0 && <>
            <ul className="my-3 max-h-56 space-y-1 overflow-auto">
              {missingSummary.map((entry, index) => <li key={`${entry.sectionId}:${index}`}>
                <button type="button" className="text-left underline" onClick={() => setSelectedId(entry.sectionId)}>
                  {entry.label}{entry.hidden ? ' (hidden section)' : ''} · {entry.count} unavailable selection{entry.count === 1 ? '' : 's'}
                </button>
              </li>)}
            </ul>
            <button type="button" disabled={saving} className="min-h-11 rounded-xl bg-white px-4 py-2 font-semibold disabled:opacity-50"
              onClick={() => {
                setDraft(current => current ? removeMissingReferences(current, missingReferences) : current);
                setMissingReferences(null); setError('');
                setMessage('Unavailable selections removed from the draft. Valid selections are preserved. Review and publish to save.');
              }}>Remove unavailable selections from draft</button>
          </>}
        </div>
      )}
      {message && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
        >
          {message}
        </div>
      )}
      {conflict && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
        >
          A newer version is live. Your draft has been preserved. Use “Discard & reload” to load it
          before publishing.
        </div>
      )}
      {loading && !draft && (
        <p role="status" className="py-12 text-center text-sm text-slate-500">
          Loading {tabOptions.find(option => option.key === tab)?.title ?? 'category'} content…
        </p>
      )}
      {!draft && !loading && (
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            void load(true);
          }}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm text-white"
        >
          Retry
        </button>
      )}
      {draft && record && (
        <fieldset disabled={saving} className="space-y-6 disabled:opacity-70">
          <div className="flex flex-wrap items-end gap-5 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="min-w-52 flex-1">
              <Field label="Home header label">
                <input
                  value={draft.tabTitle}
                  maxLength={32}
                  onChange={(event) => setDraft({ ...draft, tabTitle: event.target.value })}
                  className={inputClass}
                />
              </Field>
            </div>
            <div className="pb-3">
              <Toggle
                label="Show this tab"
                checked={draft.enabled}
                onChange={(enabled) => setDraft({ ...draft, enabled })}
              />
            </div>
            <div className="text-xs leading-5 text-slate-400">
              {record.revision === 0 ? 'Not published yet' : <>
                Version {record.revision}<br />
                Published {new Date(record.updatedAt).toLocaleString()}
              </>}
            </div>
          </div>
          {tab === 'festivals' ? <FestivalHeaderSettings onNameLoaded={setFestivalName} /> : <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">{tab === 'regional' ? 'Udupi welcome header' : 'Quick-category page header image'}</h2>
            <p className="mt-1 text-sm text-slate-600">{tab === 'regional'
              ? 'Upload a new full-width header below the search bar in Udupi. It also appears when opening the Udupi category page. Use landscape artwork, ideally 1672 × 941 px (about 16:9). Your existing dotted bottom edge and section layout stay the same. Publish to apply; clear the image to restore the default.'
              : 'The full-width image at the top after opening this quick category. This is separate from its small Home card image. Publish to apply; leave blank to keep the default.'}</p>
            <div className="mt-4 max-w-xl space-y-3">
              <ProductImageUpload imageUrl={draft.headerImageUrl || undefined} bucket="banners"
                onChange={(headerImageUrl) => setDraft({ ...draft, headerImageUrl })} />
              <Field label="Header image URL">
                <input type="url" value={draft.headerImageUrl ?? ''} maxLength={2048} placeholder="https://images.gloceries.com/…"
                  onChange={(event) => setDraft({ ...draft, headerImageUrl: event.target.value })} className={inputClass} />
              </Field>
              {draft.headerImageUrl && <button type="button" className="text-sm font-medium text-blue-600"
                onClick={() => setDraft({ ...draft, headerImageUrl: '' })}>Use default header image</button>}
            </div>
          </div>}
          {tab === 'fresh' && (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">Fresh choices</h2>
              <p className="text-sm text-slate-600">Name the three choices shown under Everyday Fresh. Then, for each section below, choose where it shows (above the choices, one choice, or all three), its heading and its products. Fruit favourites starts under Fruits and Your Neighbourhood Harvest under Village Fresh until you change them. Publish to update the app.</p>
              <div className="grid gap-4 sm:grid-cols-3">
                {FRESH_CHOICES.map(mode => <Field key={mode} label={`${mode === 'everyday' ? 'Vegetables' : mode === 'fruits' ? 'Fruits' : 'Village'} choice title`}>
                  <input className={inputClass} maxLength={24} value={(draft.freshTabs ?? DEFAULT_FRESH_TABS)[mode] ?? DEFAULT_FRESH_TABS[mode]}
                    onChange={event => setDraft({ ...draft, freshTabs: { ...DEFAULT_FRESH_TABS, ...draft.freshTabs, [mode]: event.target.value } })} />
                </Field>)}
              </div>
              <p className="text-sm text-slate-600">Choice icons: upload a square 3D icon with a transparent background, 256 × 256 px PNG. The app shows it on a light gray tile; leave blank to keep the line icon.</p>
              <div className="grid gap-4 sm:grid-cols-3">
                {FRESH_CHOICES.map(mode => <div key={mode} className="space-y-2">
                  <ProductImageUpload small bucket="categories" label={`${freshTabTitle(draft.freshTabs, mode)} icon`} imageUrl={draft.freshTabImages?.[mode] || undefined}
                    onChange={url => setDraft({ ...draft, freshTabImages: { ...draft.freshTabImages, [mode]: url } })} />
                  {draft.freshTabImages?.[mode] && <button type="button" className="text-sm font-medium text-blue-600"
                    onClick={() => setDraft({ ...draft, freshTabImages: { ...draft.freshTabImages, [mode]: '' } })}>Remove icon</button>}
                </div>)}
              </div>
            </div>
          )}
          {tab === 'festivals' && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
              <div className="max-w-2xl text-sm text-slate-600">
                <p className="font-semibold text-slate-900">Christmas cards &amp; sections</p>
                <p className="mt-1">The first section contains the three white cards below your welcome banner. Edit each title, upload its image, and choose its products or categories. The row matches the welcome artwork’s bottom edge. Set its section colour when replacing the artwork.
                  Add missing sections to your draft, edit their products and order, then publish.
                  Existing sections and selections are preserved.</p>
                <a className="mt-2 inline-block font-medium underline" href="/festival-greeting">Edit seasonal artwork and greeting</a>
              </div>
              <button type="button" disabled={createFestivalSections().every(item => draft.sections.some(section => section.id === item.id))}
                onClick={() => {
                  const next = addMissingFestivalSections(draft);
                  if (next.sections.length > 40) { setError('Remove unused sections before adding the festival layout (maximum 40 sections).'); return; }
                  setDraft(next);
                  setSelectedId('festival-puja');
                  setMessage('Festival sections added to draft. Review and publish to make them live.');
                }}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-900 disabled:opacity-40">
                Add missing festival sections
              </button>
            </div>
          )}
          {(tab === 'fresh' || tab === 'meat') && <div className="space-y-3">
            <button type="button" className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold" onClick={() => {
              const next = addMissingPremiumSections(draft, tab);
              if (next.sections.length > 40) { setError('Remove unused sections before adding the premium layout (maximum 40).'); return; }
              setDraft(next); setMessage('Missing premium sections added to draft. Existing sections and products are unchanged. Review before publishing.');
            }}>Add missing premium sections to draft</button>
            <PremiumLayoutPreview key={tab} document={draft} tab={tab} />
          </div>}
          <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
            <aside className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-800">Page blocks, top to bottom</h2>
                <span className="text-xs text-slate-400">{blocks.filter(block => !block.hidden).length} visible</span>
              </div>
              <SectionComposer sections={draft.sections} selectedId={selectedId} onAdd={(section, placement) => {
                setDraft({ ...draft, sections: insertContentSection(draft.sections, section, selectedId, placement) });
                setSelectedId(section.id);
                setMessage(section.kind === 'banner' ? 'Image ad added to draft. Upload its image, check visibility and publish when ready.' : 'Section added to draft. Choose its content and publish when ready.');
              }} />
              {page.ready ? <div className="flex flex-wrap gap-2">
                {CARD_BLOCKS.map(({ label, row }) => <button key={label} type="button" onClick={() => addRow(row)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800">Add {label.toLowerCase()}</button>)}
              </div> : <p className="text-xs text-slate-500">{page.error || (screenId ? 'Loading cards…' : 'Add this category under Quick categories to use cards and block order.')}</p>}
              <BlockList blocks={blocks} selectedId={selectedId} onSelect={setSelectedId} onMove={moveBlock} onMoveChild={moveChild}
                onToggle={toggleBlock} onToggleChild={toggleSection} onRemove={removeBlock} />
            </aside>
            <main className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              {selected ? (
                <SectionEditor sections={draft.sections} freshTabs={draft.freshTabs}
                  key={`${tab}-${selected.id}-${record.revision}`}
                  value={selected}
                  tabKey={tab}
                  tabTitle={draft.tabTitle.trim() || tab}
                  onChange={(value) =>
                    setDraft((current) => current && ({
                      ...current,
                      sections: current.sections.map((s) => (s.id === value.id ? value : s)),
                    }))
                  }
                />
              ) : selectedBlock?.row && page.options ? (
                <CardRowBlockEditor key={selectedBlock.id} row={selectedBlock.row} options={page.options} onError={setError}
                  onChange={(next) => updateRow(selectedBlock.row!.id, next)} />
              ) : (
                <p className="py-8 text-center text-sm text-slate-500">
                  {selectedBlock ? 'The app draws this block itself. Move it or hide it in the list.' : 'Select or add a block to edit its content.'}
                </p>
              )}
            </main>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-500">
                {dirty
                  ? 'Unpublished changes. Publish or discard before changing tabs.'
                  : record.revision === 0 ? 'Add your sections and publish when ready.' : 'All changes are published.'}
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMessage('');
                    page.reload();
                    void load(true);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600"
                >
                  Discard & reload
                </button>
                <button
                  type="button"
                  disabled={!dirty || saving || (conflict && contentDirty)}
                  onClick={() => void publish()}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                >
                  {saving ? 'Publishing…' : 'Publish to customer app'}
                </button>
              </div>
            </div>
          </div>
          <details
            className="rounded-2xl border border-slate-200 bg-white p-5"
            onToggle={(event) => {
              if (event.currentTarget.open) void loadHistory();
            }}
          >
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">
              Publish history & restore
            </summary>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Restore loads an earlier version into your draft. Review it and publish to make it
              live.
            </p>
            <div className="mt-3 space-y-2">
              {history.map((entry) => (
                <div
                  key={entry.revision}
                  className="flex items-center justify-between rounded-lg bg-slate-50 p-3 text-xs text-slate-600"
                >
                  <span>
                    Version {entry.revision} · {new Date(entry.changed_at).toLocaleString()}
                  </span>
                  <button
                    type="button"
                    disabled={entry.revision === record.revision}
                    onClick={() => {
                      setDraft(entry.content);
                      setSelectedId(entry.content.sections[0]?.id ?? '');
                      setMessage(
                        `Version ${entry.revision} loaded into draft. Review and publish to restore.`,
                      );
                    }}
                    className="font-semibold text-blue-600 disabled:text-slate-400"
                  >
                    Restore to draft
                  </button>
                </div>
              ))}
            </div>
          </details>
        </fieldset>
      )}
    </div>
  );
}
