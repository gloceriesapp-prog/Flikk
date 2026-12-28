'use client';

import { useRef, useState } from 'react';
import { ImagePlus, X } from '@/components/icons';
import {
  DEFAULT_SPOTLIGHT_PRESETS,
  SPOTLIGHT_TARGET_TYPES,
  SPOTLIGHT_TITLE_MAX,
  type SpotlightCard,
  type SpotlightImageFit,
  type SpotlightTargetType,
  type SpotlightTextTheme,
} from '../../../../../packages/home-content/spotlightCards.js';
import { uploadSpotlightImage } from './api';
import { SpotlightCardPreview } from './SpotlightCardPreview';
import type { SpotlightCardsAdminResponse, SpotlightCategoryOption } from './types';

interface Props {
  initial: SpotlightCard;
  isNew: boolean;
  categories: SpotlightCategoryOption[];
  destinations: Pick<SpotlightCardsAdminResponse, 'subcategories' | 'tabs' | 'sections'>;
  onClose: () => void;
  onConfirm: (card: SpotlightCard) => void;
}

const TARGET_LABEL: Record<SpotlightTargetType, string> = {
  category: 'Category page',
  subcategory: 'Subcategory page',
  home_tab: 'Quick category tab (Meat, Grocery…)',
  home_section: 'Product list from a Home section',
  deal_zone: 'Deal Zone',
  search: 'Search screen',
  store_tab: 'Stores tab',
};

export function SpotlightCardEditorModal({ initial, isNew, categories, destinations, onClose, onConfirm }: Props) {
  const [draft, setDraft] = useState<SpotlightCard>(initial);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleLogoChange(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    try { patch({ logoUrl: await uploadSpotlightImage(file) }); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not upload image.'); }
    finally { setUploading(false); }
  }

  const selectedCategory =
    draft.targetType === 'category' ? categories.find((cat) => cat.id === draft.targetId) : undefined;

  function patch(next: Partial<SpotlightCard>) {
    setError(null);
    setDraft((prev) => ({ ...prev, ...next }));
  }

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadSpotlightImage(file);
      patch({ imageUrl: url });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not upload image.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function handleSave() {
    const title = draft.title.trim();
    if (!title) return setError('Enter a card title.');
    if (!/^https:\/\/\S+$/.test(draft.imageUrl.trim())) {
      return setError('Upload an image or enter an https:// image URL.');
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(draft.bgFrom) || !/^#[0-9A-Fa-f]{6}$/.test(draft.bgTo)) {
      return setError('Background colours must be 6-digit hex codes (e.g. #FFD131).');
    }
    if (['category', 'subcategory', 'home_tab', 'home_section'].includes(draft.targetType) && !draft.targetId) {
      return setError('Choose where the card opens.');
    }
    onConfirm({
      ...draft,
      title,
      imageUrl: draft.imageUrl.trim(),
      logoUrl: draft.logoUrl?.trim() ?? '',
      bgFrom: draft.bgFrom.toUpperCase(),
      bgTo: draft.bgTo.toUpperCase(),
      targetLabel: draft.targetLabel.trim() || selectedCategory?.name || title,
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink">{isNew ? 'Add spotlight card' : 'Edit spotlight card'}</h2>
            <p className="text-xs text-muted">Shown at 108×142pt on the Home screen.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-muted transition hover:bg-black/5 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-6 overflow-y-auto p-5 md:grid-cols-[140px_1fr]">
          <div className="flex flex-col items-center gap-2">
            <SpotlightCardPreview card={draft} />
            <span className="text-[11px] font-medium text-muted">Live phone preview</span>
            <label className="mt-2 flex items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => patch({ enabled: e.target.checked })}
              />
              Visible on Home
            </label>
          </div>

          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-ink">
              Title ({draft.title.length}/{SPOTLIGHT_TITLE_MAX})
              <input
                type="text"
                maxLength={SPOTLIGHT_TITLE_MAX}
                value={draft.title}
                placeholder="e.g. Sun Protection 101"
                onChange={(e) => patch({ title: e.target.value })}
                className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-ink">Card image</span>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleFileChange(e.target.files?.[0])}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium text-ink transition hover:bg-black/5 disabled:opacity-50"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading…' : 'Upload image'}
                </button>
                {selectedCategory?.imageUrl ? (
                  <button
                    type="button"
                    onClick={() => patch({ imageUrl: selectedCategory.imageUrl! })}
                    className="rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-medium text-muted transition hover:bg-black/5 hover:text-ink"
                  >
                    Use category photo
                  </button>
                ) : null}
              </div>
              <input
                type="url"
                value={draft.imageUrl}
                placeholder="https://images.gloceries.com/banners/..."
                onChange={(e) => patch({ imageUrl: e.target.value })}
                className="rounded-lg border border-border bg-white px-3 py-2 text-xs text-ink outline-none focus:border-ink"
              />
              <span className="text-[11px] text-muted">
                PNG/WebP cutouts work best with “Bottom cutout”; full artwork works best with “Full-bleed poster”.
              </span>
            </div>

            <div className="flex flex-col gap-1.5 text-xs font-medium text-ink">
              <span>Brand logo (optional)</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} aria-label="Upload brand logo"
                onChange={(e) => void handleLogoChange(e.target.files?.[0])} />
              <input type="url" value={draft.logoUrl ?? ''} placeholder="https://…" aria-label="Brand logo link"
                onChange={(e) => patch({ logoUrl: e.target.value })} className="rounded-lg border border-border px-2.5 py-1.5 font-normal" />
              <span className="font-normal text-muted">Shown in the white tab at the top of the card. Without it, the title is shown.</span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-xs font-medium text-ink">
                Image layout
                <select
                  value={draft.imageFit}
                  onChange={(e) => patch({ imageFit: e.target.value as SpotlightImageFit })}
                  className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                >
                  <option value="contain">Bottom cutout (gradient + photo)</option>
                  <option value="cover">Full-bleed poster</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-ink">
                Text colour
                <select
                  value={draft.textTheme}
                  onChange={(e) => patch({ textTheme: e.target.value as SpotlightTextTheme })}
                  className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                >
                  <option value="dark">Dark text (light cards)</option>
                  <option value="light">White text (rich/dark cards)</option>
                </select>
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-ink">
              <input
                type="checkbox"
                checked={draft.showOverlay}
                onChange={(e) => patch({ showOverlay: e.target.checked })}
              />
              Show the title (turn off if your image already has text baked in)
            </label>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-ink">Background gradient</span>
              <div className="flex flex-wrap gap-1.5">
                {DEFAULT_SPOTLIGHT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.label}
                    onClick={() => patch({ bgFrom: preset.bgFrom, bgTo: preset.bgTo, textTheme: preset.textTheme })}
                    className="h-6 w-6 rounded-full border border-black/15 transition hover:scale-105"
                    style={{ background: `linear-gradient(180deg, ${preset.bgFrom} 0%, ${preset.bgTo} 100%)` }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted">
                  Top
                  <input
                    type="color"
                    value={/^#[0-9A-Fa-f]{6}$/.test(draft.bgFrom) ? draft.bgFrom : '#FFD131'}
                    onChange={(e) => patch({ bgFrom: e.target.value.toUpperCase() })}
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    value={draft.bgFrom}
                    maxLength={7}
                    onChange={(e) => patch({ bgFrom: e.target.value.toUpperCase() })}
                    className="w-full min-w-0 font-mono text-xs text-ink outline-none"
                  />
                </label>
                <label className="flex items-center gap-2 rounded-lg border border-border px-2.5 py-1.5 text-xs text-muted">
                  Bottom
                  <input
                    type="color"
                    value={/^#[0-9A-Fa-f]{6}$/.test(draft.bgTo) ? draft.bgTo : '#FFB400'}
                    onChange={(e) => patch({ bgTo: e.target.value.toUpperCase() })}
                    className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    value={draft.bgTo}
                    maxLength={7}
                    onChange={(e) => patch({ bgTo: e.target.value.toUpperCase() })}
                    className="w-full min-w-0 font-mono text-xs text-ink outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-xs font-medium text-ink">
                When tapped, open
                <select
                  value={draft.targetType}
                  onChange={(e) => {
                    const nextType = e.target.value as SpotlightTargetType;
                    patch({ targetType: nextType, targetId: nextType === draft.targetType ? draft.targetId : '', targetParentId: '' });
                  }}
                  className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                >
                  {SPOTLIGHT_TARGET_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {TARGET_LABEL[type]}
                    </option>
                  ))}
                </select>
              </label>

              {draft.targetType === 'category' ? (
                <label className="flex flex-col gap-1.5 text-xs font-medium text-ink">
                  Category
                  <select
                    value={draft.targetId}
                    onChange={(e) => {
                      const cat = categories.find((item) => item.id === e.target.value);
                      patch({
                        targetId: e.target.value,
                        targetLabel: cat?.name ?? draft.title,
                        ...(draft.imageUrl ? {} : cat?.imageUrl ? { imageUrl: cat.imageUrl } : {}),
                      });
                    }}
                    className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                  >
                    <option value="">Choose category…</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : ['subcategory', 'home_tab', 'home_section'].includes(draft.targetType) ? (
                <label className="flex flex-col gap-1.5 text-xs font-medium text-ink">
                  Choose
                  <select
                    value={draft.targetId}
                    onChange={(e) => {
                      const sub = destinations.subcategories.find((item) => item.id === e.target.value);
                      patch({ targetId: e.target.value, targetParentId: sub?.categoryId ?? '' });
                    }}
                    className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                  >
                    <option value="">Choose…</option>
                    {draft.targetType === 'subcategory' && destinations.subcategories.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    {draft.targetType === 'home_tab' && destinations.tabs.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    {draft.targetType === 'home_section' && destinations.sections.map((s) => <option key={s.key} value={s.key}>{s.title} ({s.products} picked)</option>)}
                  </select>
                  {draft.targetType === 'home_section' ? <span className="font-normal text-muted">Opens the products picked for that section in Home sections. The card stays hidden until it has some.</span> : null}
                </label>
              ) : (
                <label className="flex flex-col gap-1.5 text-xs font-medium text-ink">
                  Screen header label (optional)
                  <input
                    type="text"
                    maxLength={SPOTLIGHT_TITLE_MAX}
                    value={draft.targetLabel}
                    placeholder={draft.title || 'Label'}
                    onChange={(e) => patch({ targetLabel: e.target.value })}
                    className="rounded-lg border border-border bg-white px-3 py-2 text-sm text-ink outline-none focus:border-ink"
                  />
                </label>
              )}
            </div>

            {error ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border bg-[#FAFAFA] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border bg-white px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-black/5"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={handleSave}
            className="rounded-lg bg-ink px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {isNew ? 'Add card' : 'Apply changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
