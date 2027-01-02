'use client';

// "Sizes & pricing" — the Blinkit/Instamart per-size pricing model: a
// product can be sold in more than one size, and each size has its own
// price (250 g Onion at ₹15, 1 kg Onion at ₹52 — never one price scaled by
// weight). Shared by AddProductModal, EditProductModal and each type's own
// sizes (ProductFlavoursEditor) so the row UI can't drift between them. The first row is always the
// default/primary listing — its price/unit are what shows on the Inventory
// card itself; every row after it is an additional size a shopper can pick
// on the customer app's own size-chip row (ProductDetailInfo).
//
// The quantity is typed freely; the usual sizes of the chosen unit sit under
// it as one-tap buttons (product-options.ts STANDARD_SIZES).

import { useRef, type ReactNode } from 'react';
import { Plus, X } from '../icons';
import { STANDARD_SIZES, UNIT_TYPE_OPTIONS, type UnitType } from '../../lib/product-options';
import { suggestedMrp } from '../../lib/pricing';
import { customerUnitPrice, packKey, sellingPrice } from '../../lib/productValidation';
import type { ProductVariant } from '../../lib/types';

function emptyVariant(unitType: UnitType = 'g'): ProductVariant {
  return { unitType, quantity: STANDARD_SIZES[unitType][0]!, price: 0 };
}

export { emptyVariant };

export function ProductVariantsEditor({
  category,
  variants,
  onChange,
  onPackChange,
  owner = '',
  suggestMrp = true,
}: {
  category: string;
  variants: ProductVariant[];
  onChange: (variants: ProductVariant[]) => void;
  // A size became another one ("g:500" to "g:450"): types keep their price and
  // tick for it. Called when typing ends, not on every digit.
  onPackChange?: (from: string, to: string) => void;
  // "Type 1 " when these are a type's own sizes; starts every field's name.
  owner?: string;
  // Off for a pasted product: its MRP is what was given, or blank.
  suggestMrp?: boolean;
}) {
  const rowName = (index: number) => `${owner}${owner ? 'size' : 'Size'} ${index + 1}`;
  const typedFrom = useRef('');
  function resize(index: number, patch: Pick<ProductVariant, 'quantity'> & Partial<ProductVariant>) {
    const from = packKey(variants[index]!);
    updateVariant(index, patch);
    onPackChange?.(from, packKey({ ...variants[index]!, ...patch }));
  }
  function updateVariant(index: number, patch: Partial<ProductVariant>) {
    onChange(variants.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  }

  // Auto-fills a suggested MRP the moment a founder types a price, ONLY
  // when this row's own MRP is still empty — never overwrites a real
  // value they already entered or edited themselves. Still just a normal
  // editable input afterward (see ProductVariantsEditor's own file note).
  function updatePrice(index: number, price: number) {
    const variant = variants[index]!;
    // The suggested MRP follows the price as it is typed (3 -> 30 -> 300)
    // until the MRP is edited by hand; it used to stick at the first digit's
    // suggestion, which then capped the customer price and our extra.
    const untouched = variant.originalPrice == null || variant.originalPrice === suggestedMrp(category, variant.price);
    const suggestion = suggestMrp && untouched ? suggestedMrp(category, price) ?? undefined : variant.originalPrice;
    updateVariant(index, { price, originalPrice: suggestion });
  }

  function changeUnitType(index: number, unitType: UnitType) {
    // Switching unit starts from its smallest usual size instead of carrying over a number that made sense for the old one (e.g. "500"
    // surviving a switch from ml to pc would read as 500 pieces).
    resize(index, { unitType, quantity: STANDARD_SIZES[unitType][0]! });
  }

  function removeVariant(index: number) {
    onChange(variants.filter((_, i) => i !== index));
  }

  function addVariant() {
    // The next usual size not listed yet, so a new row never repeats one.
    const unitType = variants.at(-1)?.unitType ?? 'g';
    const free = STANDARD_SIZES[unitType].find((quantity) => !variants.some((v) => v.unitType === unitType && v.quantity === quantity));
    onChange([...variants, { ...emptyVariant(unitType), quantity: free ?? 0 }]);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">
        Sizes, pricing &amp; stock {!owner && variants.length > 1 && <span className="normal-case text-muted/70">— first size shown on the card</span>}
      </p>

      {variants.map((variant, index) => (
        <div key={index} className="flex flex-wrap items-end gap-2 rounded-xl border border-border p-2.5">
          <Field label="Unit"><select
            value={variant.unitType}
            onChange={(e) => changeUnitType(index, e.target.value as UnitType)}
            className="rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
            aria-label={`${rowName(index)} unit type`}
          >
            {UNIT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select></Field>

          <Field label="Quantity"><input
            type="number"
            min={0}
            step="any"
            onFocus={() => { typedFrom.current = packKey(variant); }}
            onBlur={() => { if (variant.quantity > 0) onPackChange?.(typedFrom.current, packKey(variant)); }}
            value={variant.quantity || ''}
            onChange={(e) => updateVariant(index, { quantity: Number(e.target.value) })}
            placeholder={variant.unitType === 'pc' ? 'Count' : `Qty (${variant.unitType})`}
            className="w-24 rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
            aria-label={`${rowName(index)} quantity`}
          /></Field>

          <Field label="Store price ₹" grow><input
            type="number"
            value={variant.price || ''}
            onChange={(e) => updatePrice(index, Number(e.target.value))}
            min={0}
            step="0.01"
            placeholder="Store price (or MRP)"
            className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
            aria-label={`${rowName(index)} price`}
          /></Field>

          <Field label="MRP ₹" grow><input
            type="number"
            value={variant.originalPrice ?? ''}
            onChange={(e) => updateVariant(index, { originalPrice: e.target.value ? Number(e.target.value) : undefined })}
            min={0}
            step="0.01"
            placeholder="MRP"
            className="w-full rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
            aria-label={`${rowName(index)} MRP`}
          /></Field>

          {/* Gloceries' extra on top of the store price above. Only admin
              sees it: the store is paid its own price, customers pay both. */}
          <Field label="Our extra ₹"><input
            type="number"
            min={0}
            step="any"
            value={variant.platformMarkup ?? ''}
            onChange={(e) => updateVariant(index, { platformMarkup: e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)) })}
            placeholder="Our extra ₹"
            className="w-24 rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
            aria-label={`${rowName(index)} our extra price`}
          /></Field>

          {/* Packs of this size on hand — saved per pack and summed into the
              product's stock (save_catalogue_product), which is what lets
              checkout sell it. Required by Add/Edit; 0 means out of stock. */}
          <Field label="Packs in stock"><input
            type="number"
            min={0}
            step={1}
            value={variant.stockQuantity ?? ''}
            onChange={(e) =>
              updateVariant(index, { stockDefaulted: undefined, stockQuantity: e.target.value === '' ? undefined : Math.max(0, Math.trunc(Number(e.target.value))) })
            }
            placeholder="Stock"
            className="w-24 rounded-lg border border-border bg-card px-2 py-1.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/10"
            aria-label={`${rowName(index)} packs in stock`}
          /></Field>

          <div className="flex w-full flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-muted">Usual sizes, or type your own:</span>
            {STANDARD_SIZES[variant.unitType].map((quantity) => {
              const taken = variants.some((v, i) => i !== index && v.unitType === variant.unitType && v.quantity === quantity);
              return (
                <button
                  key={quantity}
                  type="button"
                  disabled={taken}
                  aria-pressed={variant.quantity === quantity}
                  onClick={() => resize(index, { quantity })}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium disabled:opacity-40 ${variant.quantity === quantity ? 'border-ink bg-ink text-card' : 'border-border text-ink hover:bg-accent'}`}
                >
                  {quantity} {variant.unitType === 'l' ? 'L' : variant.unitType}
                </button>
              );
            })}
          </div>

          {variants.some((v, i) => i !== index && packKey(v) === packKey(variant)) && (
            <p role="alert" className="w-full text-[11px] font-medium text-danger">This size is listed twice. Change the quantity or remove one.</p>
          )}
          {(variant.platformMarkup ?? 0) > 0 && sellingPrice(variant.price, variant.originalPrice) > 0 && (
            <CustomerPriceNote variant={variant} />
          )}
          {/* No store price: the pack sells at its MRP (productValidation sellingPrice). */}
          {!(variant.price > 0) && (variant.originalPrice ?? 0) > 0 && (
            <p className="w-full text-[11px] text-muted">Sells at MRP ₹{variant.originalPrice}, shown as one price (no strike-through).</p>
          )}

          <button
            type="button"
            onClick={() => removeVariant(index)}
            disabled={variants.length === 1}
            className="ml-auto text-muted hover:text-danger disabled:opacity-30"
            aria-label={`Remove ${rowName(index)}`}
          >
            <X size={16} />
          </button>
        </div>
      ))}

      <button
        type="button"
        onClick={addVariant}
        className="flex items-center gap-1.5 self-start rounded-[10px] border border-border px-3 py-1.5 text-xs font-semibold text-ink-soft hover:bg-accent hover:text-ink"
      >
        <Plus size={13} />
        Add another size
      </button>
    </div>
  );
}

function Field({ label, grow = false, children }: { label: string; grow?: boolean; children: ReactNode }) {
  return (
    <label className={`flex flex-col gap-1 text-[11px] font-medium text-muted ${grow ? 'min-w-24 flex-1' : ''}`}>
      {label}
      {children}
    </label>
  );
}

// What the customer will pay for this size, and a warning when MRP cuts our
// extra short (selling above MRP is not allowed).
function CustomerPriceNote({ variant }: { variant: ProductVariant }) {
  const storePrice = sellingPrice(variant.price, variant.originalPrice);
  const customer = customerUnitPrice(storePrice, variant.platformMarkup, variant.originalPrice);
  const kept = Math.round((customer - storePrice) * 100) / 100;
  const capped = kept < (variant.platformMarkup ?? 0);
  return (
    <p className={`w-full text-[11px] ${capped ? 'text-danger' : 'text-muted'}`}>
      Store gets ₹{storePrice} · customer pays ₹{customer} · we keep ₹{kept}
      {capped ? ' (capped at MRP)' : ''}
    </p>
  );
}
