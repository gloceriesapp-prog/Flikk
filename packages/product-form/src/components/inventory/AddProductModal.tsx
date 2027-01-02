'use client';

// Add-product surface — same field set as EditProductModal, plus the one
// check that matters here: a store can't list the same product twice
// (name match is case/whitespace-insensitive, scoped to the chosen store
// only — Onion at two different stores is the normal cheapest-wins case,
// Onion twice at the same store is a data-entry mistake). onAdd is async —
// InventoryPage POSTs to /api/products (service-role write, see that
// route's own note) and refetches the live list; this modal just shows a
// submitting state and surfaces whatever error comes back.
//
// Category comes from the admin's own tree (CataloguePicker) and price/unit are
// replaced by a real per-size variant list (ProductVariantsEditor) — see
// that component's own note on the Blinkit/Instamart pricing model this
// follows.

import { SlotDeliveryField, type SlotDelivery } from './SlotDeliveryField';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import type { CatalogueTreeCategory } from '../../lib/catalogueTree';
import { X } from '../icons';
import type { NewProductInput, Product, ProductOption, Serving, StockStatus } from '../../lib/types';
import { FRESHNESS_TAG_PRESETS } from '../../lib/mock-data';
import type { StoreOption } from '../../lib/storeOption';
import { VegChoice } from './VegChoice';
import { BrandPicker } from './BrandPicker';
import { CatalogueNameInput } from './CatalogueNameInput';
import { CataloguePicker, type CataloguePlacement } from './CataloguePicker';
import { formatVariantUnit, sellingPrice, toProductOptions, validateProductInput, renamePack } from '../../lib/productValidation';
import { ImageStyleBox, type ImageStyleBoxProps, type ImageStyleChoice } from './ImageStyleBox';
import { ProductGalleryEditor } from './ProductGalleryEditor';
import { appendProductPhotos, swapFirstGalleryPhoto, originalProductPhoto, type UploadedPhoto } from '../../lib/productPhotoUpload';
import { ChickenOptionsEditor } from './ChickenOptionsEditor';
import { IngredientsField } from './IngredientsField';
import { NutritionEditor } from './NutritionEditor';
import { CopyFromProduct } from './CopyFromProduct';
import type { CopySource } from '../../lib/copySource';
import { toNutrition, type Nutrition } from '../../lib/nutrition';
import { ProductVariantsEditor, emptyVariant } from './ProductVariantsEditor';
import { ProductFlavoursEditor } from './ProductFlavoursEditor';
import { ServingOptionsEditor } from './ServingOptionsEditor';
import { PasteJsonBox } from './PasteJsonBox';
import { PHOTO_NOTE, type PastedProduct } from '../../lib/productJson';
import { PreorderEditor } from './PreorderEditor';
import { createPortal } from 'react-dom';

const STOCK_OPTIONS: { value: StockStatus; label: string }[] = [
  { value: 'in_stock', label: 'In stock' },
  { value: 'low_stock', label: 'Low stock' },
  { value: 'out_of_stock', label: 'Out of stock' },
];

const FIELD_CLASS =
  'w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10';

function makeEmptyDraft(stores: StoreOption[]) {
  return {
    name: '',
    localName: '',
    category: '',
    description: '',
    storeId: stores[0]?.id ?? '',
    variants: [emptyVariant()],
    stockStatus: 'in_stock' as StockStatus,
    imageUrl: undefined as string | undefined,
    extraImageUrls: [] as string[],
    options: [] as ProductOption[],
    cutOptionsEnabled: false,
    waiveCommission: false,
    showUnitPrice: false,
    morningSlot: false,
    slotDelivery: 'none' as SlotDelivery,
    servingOptions: [] as Serving[],
    preorderEnabled: false,
    preorderMinQty: 1,
    preorderLeadDays: 0,
    nutrition: null as Nutrition | null,
    ingredients: '',
    bulkMinKg: null as number | null,
    bgColor: undefined as string | undefined,
    subCategoryId: undefined as string | undefined,
    brandId: undefined as string | undefined,
    catalogueItemId: undefined as string | undefined,
    isVeg: null as boolean | null,
    freshnessTag: '',
  };
}

// What the site showing the form supplies. Anything left out is not offered.
export interface ProductFormHost {
  // The Category › Sub-category list.
  loadTree: () => Promise<CatalogueTreeCategory[]>;
  // Adding a brand or sub-category goes live without review.
  allowCreate?: boolean;
  // Admin only: fill the form from one product's JSON.
  pasteJson?: boolean;
  // Admin's version adds the paid Premium background.
  renderImageStyle?: (props: ImageStyleBoxProps) => ReactNode;
  homeSections?: { keys: string[]; panel: ReactNode };
  // Finds products to copy category, brand, nutrition and ingredients from.
  searchCopySources?: (query: string, signal: AbortSignal) => Promise<CopySource[]>;
  // Extra class on the overlay, for a site with its own colour theme.
  className?: string;
}

export function ProductForm({
  loadTree,
  allowCreate = false,
  pasteJson = false,
  renderImageStyle = (props) => <ImageStyleBox {...props} />,
  homeSections,
  searchCopySources,
  className = '',
  stores,
  existingProducts,
  quickTabTitle,
  onClose,
  onAdd,
}: ProductFormHost & {
  stores: StoreOption[];
  existingProducts: Product[];
  quickTabTitle?: string;
  onClose: () => void;
  // homeKeys: Home sections to pick the new product in once it is created.
  // imageStyle: Premium opens the generate step once the product exists.
  // pasted: filled from JSON, so it is saved as pending.
  onAdd: (product: NewProductInput, homeKeys: string[], imageStyle: ImageStyleChoice, pasted?: { nameKn: string }) => Promise<void>;
}) {
  const [draft, setDraft] = useState(() => makeEmptyDraft(stores));
  const [removeGeminiWatermark, setRemoveGeminiWatermark] = useState(false);
  const [imageStyle, setImageStyle] = useState<ImageStyleChoice>({ style: 'standard' });
  const quickTabOnly = quickTabTitle !== undefined;
  const category = quickTabTitle ?? draft.category;
  const setPlacement = useCallback((placement: CataloguePlacement) => setDraft((d) => ({ ...d, ...placement })), []);
  const [pasted, setPasted] = useState<{ nameKn: string; notes: string[]; photos: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [flavourUploading, setFlavourUploading] = useState(false);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const photosUploading = flavourUploading || galleryUploading;
  const photoVersions = useRef(new Map<string, UploadedPhoto>());
  const rememberPhoto = (photo: UploadedPhoto) => {
    photoVersions.current.set(photo.url, photo);
    if (photo.originalUrl) photoVersions.current.set(photo.originalUrl, photo);
  };
  function changeImageStyle(next: ImageStyleChoice) {
    if (photosUploading || submitting) return;
    try {
      const resolve = (url?: string) => {
        if (!url) return undefined;
        const photo = photoVersions.current.get(url);
        if (!photo) {
          if (next.style === 'none') throw new Error('Upload this photo again to retain its original background.');
          return { url, bgColor: null };
        }
        return next.style === 'none' ? originalProductPhoto(photo) : photo;
      };
      const cover = resolve(draft.imageUrl);
      const extraImageUrls = draft.extraImageUrls.map(url => resolve(url)!.url);
      const options = draft.options.map(option => ({ ...option,
        imageUrl: resolve(option.imageUrl)?.url,
        extraImageUrls: (option.extraImageUrls ?? []).map(url => resolve(url)!.url),
      }));
      setDraft(current => ({ ...current, imageUrl: cover?.url, bgColor: cover?.bgColor ?? undefined, extraImageUrls, options }));
      setImageStyle(next);
      setError(null);
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not change image style.'); }
  }

  // The category follows the sub-category. The store chosen here stays.
  async function fillFromPaste(product: PastedProduct) {
    const notes = [...product.notes];
    const tree = await loadTree().catch(() => null);
    if (!tree) throw new Error('Could not load your categories. Press Proceed again.');
    const wanted = product.subCategory.toLowerCase();
    let found = tree.flatMap((c) => c.subCategories.filter((s) => s.name.trim().toLowerCase() === wanted)
      .map((s) => ({ subCategoryId: s.id, category: c.name })));
    // A category in the JSON has to be the sub-category's own.
    if (product.category && found.length) {
      const match = found.filter((f) => f.category.trim().toLowerCase() === product.category.toLowerCase());
      if (!match.length) {
        throw new Error(`“${product.subCategory}” is under ${found.map((f) => f.category).join(' and ')}, not “${product.category}”. Fix the category or remove it.`);
      }
      found = match;
    }
    if (found.length > 1) notes.push(`“${product.subCategory}” is in ${found.map((f) => f.category).join(' and ')}. Pick the category below.`);
    else if (!found.length) notes.push(product.subCategory ? `No sub-category is named “${product.subCategory}”. Pick one below.` : 'Pick the sub-category below.');
    const store = stores.find((s) => s.id === draft.storeId);
    if (product.store && store && product.store.toLowerCase() !== store.name.trim().toLowerCase()) {
      notes.push(`The JSON names ${product.store}. It will be added to ${store.name}.`);
    }
    setError(null);
    setPasted({ nameKn: product.nameKn, notes, photos: product.photos });
    setDraft((d) => ({ ...d, name: product.name, variants: product.variants, options: [], catalogueItemId: undefined,
      ...(found.length === 1 ? found[0] : { subCategoryId: undefined, category: '' }),
      description: product.description, localName: product.localName, ingredients: product.ingredients, isVeg: product.isVeg }));
  }

  async function handleAdd() {
    if (photosUploading || submitting) return;
    const name = draft.name.trim();
    const store = stores.find((s) => s.id === draft.storeId);
    if (!name || !store) return;

    const alreadyListed = existingProducts.some(
      (p) => !p.quickTabKey && p.storeId === draft.storeId && p.name.trim().toLowerCase() === name.toLowerCase(),
    );
    if (alreadyListed) {
      setError(`${name} is already listed in ${store.name}.`);
      return;
    }

    const defaultVariant = draft.variants[0];
    if (!defaultVariant) return;
    // Checkout only sells counted packs: without a count for every size the
    // product would be approved but unorderable.
    if (!quickTabOnly && !draft.subCategoryId) {
      setError('Pick where this product is listed (Category › Sub-category).');
      return;
    }
    if (draft.variants.some((v) => v.stockQuantity == null)) {
      setError('Enter packs in stock for every size (0 if none).');
      return;
    }

    try {
      toProductOptions(draft);
      toNutrition(draft);
      validateProductInput({ ...draft, category });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check the product details.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onAdd({
        name,
        localName: draft.localName.trim() || undefined,
        category,
        description: draft.description.trim() || undefined,
        storeId: store.id,
        // Denormalized from the default (first) variant — see
        // lib/productValidation.ts toProductRow, which the API route
        // recomputes server-side from `variants` anyway; these just keep
        // NewProductInput's shape satisfied.
        price: sellingPrice(defaultVariant.price, defaultVariant.originalPrice),
        originalPrice: defaultVariant.originalPrice,
        unit: formatVariantUnit(defaultVariant),
        variants: draft.variants,
        stockStatus: draft.stockStatus,
        imageUrl: draft.imageUrl,
        extraImageUrls: draft.extraImageUrls,
        options: draft.options,
        cutOptionsEnabled: draft.cutOptionsEnabled,
        waiveCommission: draft.waiveCommission,
        showUnitPrice: draft.showUnitPrice,
        morningSlot: draft.morningSlot,
        slotDelivery: draft.slotDelivery,
        servingOptions: draft.servingOptions,
        preorderEnabled: draft.preorderEnabled,
        preorderMinQty: draft.preorderMinQty,
        preorderLeadDays: draft.preorderLeadDays,
        nutrition: draft.nutrition ?? undefined,
        ingredients: draft.ingredients.trim() || undefined,
        bulkMinKg: draft.bulkMinKg,
        bgColor: draft.bgColor,
        subCategoryId: draft.subCategoryId,
        brandId: draft.brandId,
        catalogueItemId: draft.catalogueItemId,
        isVeg: draft.isVeg,
        freshnessTag: draft.freshnessTag || undefined,
      }, homeSections?.keys ?? [], draft.imageUrl ? imageStyle : { style: 'standard' }, pasted ? { nameKn: pasted.nameKn.trim() } : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add product — try again.');
      setSubmitting(false);
    }
  }

  // Portalled to <body> so the overlay covers the whole screen, not just the
  // transformed page area.
  const close = () => { if (!submitting) onClose(); };
  return createPortal(
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 ${className}`} onClick={close}>
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <h3 className="text-lg font-semibold text-ink">Add product</h3>
          <button type="button" onClick={close} disabled={submitting} className="text-muted hover:text-ink" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col gap-4 overflow-y-auto px-6 py-5">
          <select
            value={draft.storeId}
            onChange={(e) => {
              setError(null);
              setDraft({ ...draft, storeId: e.target.value });
            }}
            className={FIELD_CLASS}
            aria-label="Store"
          >
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.district}
              </option>
            ))}
          </select>

          {pasteJson && !quickTabOnly && <PasteJsonBox notes={(pasted?.notes ?? []).filter((note) => {
            const size = /^Size (\d+): enter the MRP/.exec(note);
            if (note === PHOTO_NOTE) return !draft.imageUrl;
            return !size || !draft.variants[Number(size[1]) - 1]?.originalPrice;
          })} onFill={fillFromPaste} />}
          {pasted && <p className="text-xs text-muted">Pasted products wait for approval before customers see them.</p>}

          {!quickTabOnly && searchCopySources && <CopyFromProduct search={searchCopySources} onPick={(source) => {
            setError(null);
            setDraft((d) => ({ ...d,
              category: source.category, subCategoryId: source.subCategoryId ?? undefined, brandId: source.brandId ?? undefined,
              nutrition: source.nutrition, ingredients: source.ingredients ?? '',
            }));
          }} />}

          <ProductGalleryEditor
            fileOrder={pasted?.photos}
            preserveOriginal={imageStyle.style === 'none'} removeGeminiWatermark={removeGeminiWatermark} onPhotoUploaded={rememberPhoto}
            coverUrl={draft.imageUrl}
            coverFields={
              <CatalogueNameInput
                value={draft.name}
                onChange={(name) => {
                  setError(null);
                  setDraft((d) => ({ ...d, name }));
                }}
                onPick={(item) => {
                  setError(null);
                  setDraft((d) => ({ ...d, name: item.name, catalogueItemId: quickTabOnly ? undefined : item.id }));
                  if (!quickTabOnly && item.subCategoryId && item.categoryName) setPlacement({ subCategoryId: item.subCategoryId, category: item.categoryName });
                }}
              />
            }
            urls={draft.extraImageUrls ?? []}
            hasCover={Boolean(draft.imageUrl)}
            onChange={(extraImageUrls) => setDraft((current) => ({ ...current, extraImageUrls }))}
            onSwapCover={() => setDraft((current) => {
              const photos = swapFirstGalleryPhoto(current);
              return photos ? { ...current, ...photos, bgColor: undefined } : current;
            })}
            onUpload={(photos, replaceCover) => setDraft((current) => ({ ...current, ...appendProductPhotos(current, photos, replaceCover) }))}
            onUploadingChange={setGalleryUploading}
          />

          {renderImageStyle({ removeGeminiWatermark, onRemoveGeminiWatermarkChange: setRemoveGeminiWatermark, value: imageStyle, category, onChange: changeImageStyle, disabled: photosUploading || submitting })}


          {pasted && <input
            value={pasted.nameKn}
            onChange={(e) => setPasted({ ...pasted, nameKn: e.target.value })}
            className={FIELD_CLASS}
            placeholder="Kannada name — optional"
            aria-label="Kannada name"
          />}
          <input
            value={draft.localName}
            onChange={(e) => setDraft({ ...draft, localName: e.target.value })}
            className={FIELD_CLASS}
            placeholder="Local name (e.g. Eerulli) — optional"
            aria-label="Local name"
          />

          {quickTabOnly ? (
            <label className="grid gap-1 text-sm font-medium">
              Quick category
              <input className={FIELD_CLASS} value={category} readOnly />
            </label>
          ) : <CataloguePicker loadTree={loadTree} allowCreate={allowCreate} subCategoryId={draft.subCategoryId} onChange={setPlacement} />}

          <BrandPicker allowCreate={allowCreate} brandId={draft.brandId} onChange={(brandId) => setDraft((d) => ({ ...d, brandId }))} />

          <ChickenOptionsEditor
            category={category}
            name={draft.name}
            enabled={draft.cutOptionsEnabled ?? false}
            bulkMinKg={draft.bulkMinKg ?? null}
            onChange={(next) => setDraft({ ...draft, ...next })}
          />

          <textarea
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            className={`${FIELD_CLASS} min-h-[72px] resize-none`}
            placeholder="Description — optional"
            aria-label="Description"
          />

          {existingProducts.some((p) => p.ingredients === undefined) ? <p className="text-xs text-muted">Ingredients need a database update before they can be added.</p> : (
            <IngredientsField value={draft.ingredients} onChange={(ingredients) => setDraft((current) => ({ ...current, ingredients }))} />
          )}

          {existingProducts.some((p) => p.nutrition === undefined) ? <p className="text-xs text-muted">Nutrition info needs a database update before it can be added.</p> : (
            <NutritionEditor value={draft.nutrition} onChange={(nutrition) => setDraft((current) => ({ ...current, nutrition }))} />
          )}

          <ProductVariantsEditor category={category} suggestMrp={!pasted} variants={draft.variants} onChange={(variants) => setDraft({ ...draft, variants })}
            onPackChange={(from, to) => setDraft((current) => ({ ...current, options: renamePack(current.options ?? [], from, to) }))} />

          <ProductFlavoursEditor category={category} preserveOriginal={imageStyle.style === 'none'} removeGeminiWatermark={removeGeminiWatermark} onPhotoUploaded={rememberPhoto} variants={draft.variants} options={draft.options ?? []} onChange={(options) => setDraft((current) => ({ ...current, options }))} onBusyChange={setFlavourUploading} />

          <ServingOptionsEditor value={draft.servingOptions ?? []} onChange={(servingOptions) => setDraft({ ...draft, servingOptions })} />
          {!quickTabOnly && <PreorderEditor value={draft} onChange={(preorder) => setDraft({ ...draft, ...preorder })} variants={draft.variants} onVariantsChange={(variants) => setDraft({ ...draft, variants })} />}

          {(draft.variants.some((v) => (v.platformMarkup ?? 0) > 0) || draft.waiveCommission) && (
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={draft.waiveCommission ?? false}
                onChange={(e) => setDraft({ ...draft, waiveCommission: e.target.checked })}
              />
              No commission from the store on this product (we earn only our extra)
            </label>
          )}
          <label className="flex items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={draft.showUnitPrice ?? false}
              onChange={(e) => setDraft({ ...draft, showUnitPrice: e.target.checked })}
            />
            Show price per kg / L / piece on the card (e.g. ₹63.6/kg)
          </label>
          {!draft.preorderEnabled && <label className="flex items-start gap-2 text-sm text-ink">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={draft.morningSlot ?? false}
              onChange={(e) => setDraft({ ...draft, morningSlot: e.target.checked })}
            />
            <span>
              Morning delivery slot (milk, bread, fish)
              <span className="block text-xs text-muted">A cart of only these items from one shop can be booked for the early morning slot instead of quick delivery.</span>
            </span>
          </label>}
          {!draft.preorderEnabled && <SlotDeliveryField value={draft.slotDelivery ?? 'none'} onChange={(slotDelivery) => setDraft({ ...draft, slotDelivery })} />}

          {/* Same field the customer app's ProductCard reads. Optional for
              every category: left as "Not set", the product shows no
              veg/non-veg mark. */}
          <VegChoice value={draft.isVeg} onChange={(isVeg) => setDraft({ ...draft, isVeg })} />

          <label className="text-xs font-medium text-muted">Product badge (optional)</label>
          <select
            value={draft.freshnessTag}
            onChange={(e) => setDraft({ ...draft, freshnessTag: e.target.value })}
            className={FIELD_CLASS}
            aria-label="Product badge"
          >
            <option value="">None</option>
            {FRESHNESS_TAG_PRESETS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>

          <select
            value={draft.stockStatus}
            onChange={(e) => setDraft({ ...draft, stockStatus: e.target.value as StockStatus })}
            className={FIELD_CLASS}
            aria-label="Stock status"
          >
            {STOCK_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {quickTabOnly ? <p className="text-xs text-muted">Publish this quick category to show the product here and in customer search.</p> : homeSections && <div className="flex flex-col gap-2 border-t border-border pt-4">
            <div>
              <p className="text-sm font-medium text-ink">Show on Home</p>
              <p className="text-xs text-muted">Pick the Home sections this product should appear in. Reorder them on the &ldquo;All&rdquo; tab layout page.</p>
            </div>
            {homeSections.panel}
          </div>}
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-danger">{error}</p>}
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
          <button
            type="button"
            onClick={close}
            disabled={submitting}
            className="rounded-full border border-border px-4 py-2 text-sm font-medium text-ink-soft hover:bg-accent"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleAdd}
            disabled={!draft.name.trim() || submitting || photosUploading}
            className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-brand-strong"
          >
            {photosUploading ? 'Uploading photos…' : submitting ? 'Adding…' : 'Add'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
