"use client";

import { useEffect, useRef, useState } from "react";
import {
  CUT_SIZES,
  cutLabel,
  defaultChoice,
  isChoiceAvailable,
  isChoiceComplete,
  lineKey,
  priceFor,
  servingLabel,
  type Choice,
  type Product,
} from "@/lib/products";
import { formatRupees } from "@/lib/pricing";
import { addChoice, MAX_QUANTITY_PER_ITEM, useLine } from "@/store/cart";
import { Icon } from "@/components/layout/Icon";

// Bottom sheet for packs, flavours, chicken cut and serving. Native <dialog>
// like LocationSheet (focus trap, Escape, backdrop). Adds one of the chosen
// line per tap; prices come from the product's own pack/flavour prices.
export function OptionsSheet({ product, onClose }: { product: Product; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState<Choice>(() => defaultChoice(product));
  const inCart = useLine(lineKey(product.id, choice))?.quantity ?? 0;
  const { price, mrp } = priceFor(product, choice);
  const complete = isChoiceComplete(product, choice);
  const available = isChoiceAvailable(product, choice);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const pick = (patch: Partial<Choice>) => setChoice((c) => ({ ...c, ...patch }));
  const pill = (selected: boolean, disabled = false) =>
    `press rounded-xl border px-3 py-2.5 text-left text-[13.5px] font-semibold ${
      selected ? "border-action bg-action-soft text-action" : "border-line bg-white"
    } ${disabled ? "opacity-40" : ""}`;

  return (
    <dialog ref={ref} className="sheet" aria-labelledby={`options-${product.id}`} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="px-5 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))]">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
        <div className="flex items-start justify-between gap-4">
          <h2 id={`options-${product.id}`} className="text-[18px] leading-[23px] font-extrabold">
            {product.name}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface">
            <Icon name="close" size={16} />
          </button>
        </div>

        {product.packs.length > 1 && (
          <Group title="Pack size">
            {product.packs.map((pack) => {
              const shown = priceFor(product, { ...choice, variantId: pack.id });
              return (
                <button key={pack.id} type="button" disabled={!pack.available} aria-pressed={choice.variantId === pack.id} onClick={() => pick({ variantId: pack.id })} className={pill(choice.variantId === pack.id, !pack.available)}>
                  <span className="block">{pack.label}</span>
                  <span className="block text-[12.5px] font-bold text-ink">{pack.available ? formatRupees(shown.price) : "Out of stock"}</span>
                </button>
              );
            })}
          </Group>
        )}

        {product.flavours.length > 0 && (
          <Group title="Flavour">
            {product.flavours.map((f) => (
              <button key={f.id} type="button" disabled={!f.available} aria-pressed={choice.optionId === f.id} onClick={() => pick({ optionId: f.id })} className={pill(choice.optionId === f.id, !f.available)}>
                {f.name}
                {!f.available && <span className="block text-[12px] text-ink-4">Out of stock</span>}
              </button>
            ))}
          </Group>
        )}

        {product.needsCut && (
          <Group title="Cut size (required)">
            {CUT_SIZES.map((cut) => (
              <button key={cut} type="button" aria-pressed={choice.cutSize === cut} onClick={() => pick({ cutSize: cut })} className={pill(choice.cutSize === cut)}>
                {cutLabel(cut)}
              </button>
            ))}
          </Group>
        )}

        {product.servings.length > 1 && (
          <Group title="Serve it">
            {product.servings.map((s) => (
              <button key={s} type="button" aria-pressed={choice.serving === s} onClick={() => pick({ serving: s })} className={pill(choice.serving === s)}>
                {servingLabel(s)}
              </button>
            ))}
          </Group>
        )}

        <button
          type="button"
          disabled={!complete || !available || inCart >= MAX_QUANTITY_PER_ITEM}
          onClick={() => {
            addChoice(product, choice);
            onClose();
          }}
          className="press mt-5 flex h-12 w-full items-center justify-between rounded-xl bg-action px-4 text-white disabled:bg-ink/20"
        >
          <span className="text-[15px] font-extrabold">
            {formatRupees(price)}
            {mrp > price && <s className="ml-1.5 text-[12.5px] font-semibold opacity-70">{formatRupees(mrp)}</s>}
          </span>
          <span className="text-[15px] font-bold">
            {!complete ? (product.needsCut && !choice.cutSize ? "Choose a cut size" : "Choose how to serve") : !available ? "Out of stock" : inCart ? `Add one more (${inCart} in cart)` : "Add to cart"}
          </span>
        </button>
      </div>
    </dialog>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="mt-4">
      <legend className="mb-2 text-[12px] font-bold tracking-[0.06em] text-ink-3 uppercase">{title}</legend>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </fieldset>
  );
}
