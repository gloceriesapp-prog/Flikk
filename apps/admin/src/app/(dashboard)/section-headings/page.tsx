'use client';

import { SWITCH_ONLY_BLOCKS } from '../../../../../../packages/home-content/homeBlocks.js';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import { Field, inputClass } from '@/features/home-content/Fields';
import type { AppContent } from '@/lib/appContentValidation';
import {
  sectionHeading,
  sectionHeadingKey,
  type SectionHeadingField,
} from '../../../../../../packages/home-content/sectionHeadings.js';

type Section = { id: string; title: string; subtitle: string };
type Destination = { key: string; title: string };
const BUILTINS: Destination[] = [
  { key: 'all', title: 'Home - All' },
  { key: 'categories', title: 'Home category groups' },
  { key: 'grocery', title: 'Grocery' },
  { key: 'fresh', title: 'Fresh' },
  { key: 'regional', title: 'Udupi' },
  { key: 'meat', title: 'Non Veg' },
  { key: 'festivals', title: 'Christmas / Festival' },
];
async function json<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal, cache: 'no-store' });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Could not load section headers.');
  return body;
}
export default function SectionHeadingsPage() {
  const [content, setContent] = useState<AppContent>();
  const [destinations, setDestinations] = useState(BUILTINS);
  const [scope, setScope] = useState('all');
  const [sections, setSections] = useState<Section[]>([]);
  const [id, setId] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dirty, setDirty] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      json<AppContent>('/api/app-content', controller.signal),
      json<Destination[]>('/api/home-content', controller.signal),
    ])
      .then(([data, tabs]) => {
        if (controller.signal.aborted) return;
        setContent(data);
        setDirty(false);
        setDestinations([
          ...BUILTINS,
          ...tabs.filter((tab) => !BUILTINS.some((item) => item.key === tab.key)),
        ]);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [reload]);
  useEffect(() => {
    const controller = new AbortController();
    const load =
      scope === 'categories'
        ? json<{ id: string; name: string }[]>('/api/category-sections', controller.signal).then(
            (rows) => rows.map((row) => ({ id: row.id, title: row.name, subtitle: '' })),
          )
        : scope === 'all'
          ? json<{ key: string; title: string | null; subtitle: string | null }[]>(
              '/api/home-sections',
              controller.signal,
            ).then((rows) =>
              rows
                .filter(
                  (row) => !['brand-footer', 'welcome-banner', 'deals-section', ...SWITCH_ONLY_BLOCKS].includes(row.key),
                )
                .map((row) => ({
                  id: row.key,
                  title: row.title || row.key,
                  subtitle: row.subtitle || '',
                })),
            )
          : json<{
              content: {
                sections: { id: string; title: string; subtitle: string; kind: string }[];
              };
            }>(`/api/home-content/${encodeURIComponent(scope)}`, controller.signal).then((data) =>
              data.content.sections
                .filter((section) => section.kind !== 'footer')
                .map((section) => ({
                  id: section.id,
                  title: section.title || section.id,
                  subtitle: section.subtitle,
                })),
            );
    load
      .then((rows) => {
        if (!controller.signal.aborted) {
          setSections(rows);
          setId(rows[0]?.id || '');
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [scope, reload]);
  function changeScope(next: string) {
    setLoading(true);
    setError('');
    setMessage('');
    setSections([]);
    setId('');
    setScope(next);
  }
  function reloadSaved() {
    setLoading(true);
    setError('');
    setMessage('');
    setSections([]);
    setId('');
    setReload((value) => value + 1);
  }
  const selected = sections.find((section) => section.id === id);
  const heading = sectionHeading(content?.copy ?? {}, scope, id);
  const titleInput = content?.copy[sectionHeadingKey(scope, id, 'title')] ?? '';
  const subtitleInput = content?.copy[sectionHeadingKey(scope, id, 'subtitle')] ?? '';
  function update(field: SectionHeadingField, value: string) {
    setContent((previous) =>
      previous
        ? { ...previous, copy: { ...previous.copy, [sectionHeadingKey(scope, id, field)]: value } }
        : previous,
    );
    setDirty(true);
    setMessage('');
  }
  async function save() {
    if (!content) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/app-content', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Content-Revision': content.updatedAt ?? 'new',
        },
        body: JSON.stringify(content),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save section headers.');
      setContent(result);
      setDirty(false);
      setMessage(
        'Section headers saved. Reload the customer app to refresh its shared content cache. Changes also appear when that cache next refreshes.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Section headers</h1>
        <p className="mt-2 text-sm text-muted">
          Choose a Home destination and section. Add a square image, title and subtitle beside its
          existing See all destination. Banner artwork, product selections and prices stay managed
          in{' '}
          <Link href="/home-sections" className="text-blue-700 underline">
            All tab layout
          </Link>{' '}
          and{' '}
          <Link href="/home-content" className="text-blue-700 underline">
            category-tab content
          </Link>
          .
        </p>
      </div>
      {error && (
        <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}{' '}
          <button type="button" onClick={reloadSaved} className="ml-2 underline">
            Reload saved content
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="text-sm text-green-700">
          {message}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Home destination">
          <select
            className={inputClass}
            value={scope}
            disabled={saving || uploading}
            onChange={(event) => changeScope(event.target.value)}
          >
            {destinations.map((tab) => (
              <option key={tab.key} value={tab.key}>
                {tab.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Section">
          <select
            className={inputClass}
            value={id}
            disabled={loading || uploading || saving}
            onChange={(event) => setId(event.target.value)}
          >
            {sections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.title}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {loading ? (
        <p className="text-sm text-muted">Loading sections...</p>
      ) : selected && content ? (
        <fieldset
          disabled={saving}
          className="space-y-5 rounded-2xl border border-border bg-white p-5"
        >
          <Field
            label="Heading image"
            hint="Square artwork, ideally 144 x 144 px or larger. Blank hides the image without leaving an empty box. This is separate from the section banner."
          >
            <ProductImageUpload
              key={`${scope}:${id}`}
              bucket="appsui"
              imageUrl={heading.imageUrl}
              onUploadingChange={setUploading}
              onChange={(url) => update('imageUrl', url)}
            />
          </Field>
          {heading.imageUrl && (
            <button
              type="button"
              className="text-sm font-semibold text-red-600"
              onClick={() => update('imageUrl', '')}
            >
              Remove heading image
            </button>
          )}
          <Field label="Title" hint="Blank uses the section’s existing title.">
            <input
              className={inputClass}
              maxLength={120}
              placeholder={selected.title}
              value={titleInput}
              onChange={(event) => update('title', event.target.value)}
            />
          </Field>
          <Field label="Subtitle" hint="Blank uses the section’s existing supporting text.">
            <textarea
              className={inputClass}
              maxLength={300}
              rows={2}
              placeholder={selected.subtitle}
              value={subtitleInput}
              onChange={(event) => update('subtitle', event.target.value)}
            />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={heading.showSeeAll}
              onChange={(event) => update('showSeeAll', String(event.target.checked))}
            />
            Move existing See all action to the header
          </label>
          <p className="text-xs text-muted">
            A See all link appears only when this section already has a valid collection action.
            Turning this off keeps its existing footer button. No empty links are created.
          </p>
          <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-4">
            {heading.imageUrl && (
              <Image
                unoptimized
                src={heading.imageUrl}
                alt=""
                width={44}
                height={44}
                className="h-11 w-11 shrink-0 rounded-xl bg-gradient-to-b from-[#ECECF5] to-[#B4B8CD] object-contain object-bottom"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xl font-bold leading-6 text-[#293242]">
                {heading.title || selected.title}
              </p>
              <p className="text-sm leading-[18px] text-[#64708A]">
                {heading.subtitle || selected.subtitle}
              </p>
            </div>
            {heading.showSeeAll && (
              <span className="text-base font-semibold text-[#174EA6]">See all</span>
            )}
          </div>
        </fieldset>
      ) : (
        !loading && (
          <p className="text-sm text-muted">No editable section headings in this destination.</p>
        )
      )}
      <button
        type="button"
        disabled={!dirty || saving || uploading || !content}
        onClick={save}
        className="rounded-xl bg-[#155DFC] px-5 py-3 text-sm font-semibold text-white disabled:opacity-40"
      >
        {saving ? 'Saving...' : 'Save section headers'}
      </button>
    </div>
  );
}
