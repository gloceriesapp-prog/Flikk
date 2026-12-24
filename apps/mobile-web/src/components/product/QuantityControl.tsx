"use client";

import { useState } from "react";
import { choiceLabel, defaultChoice, lineKey, needsChoice, type Product } from "@/lib/products";
import { changeLine, changeQuantity, MAX_QUANTITY_PER_ITEM, useLine, useProductLines } from "@/store/cart";
import { Icon } from "@/components/layout/Icon";
import { OptionsSheet } from "./OptionsSheet";

// Square "+" that widens leftward into a − qty + stepper (36px tall, same skin).
const skin =
  "h-9 rounded-[9px] border border-action bg-[radial-gradient(82%_82%_at_8%_92%,var(--color-action-soft)_0,#fff_100%)] text-action shadow-[0_3px_8px_rgb(27_30_36/0.05)]";

function Stepper({ name, quantity, onMinus, onPlus, plusDisabled }: { name: string; quantity: number; onMinus: () => void; onPlus: () => void; plusDisabled?: boolean }) {
  if (quantity === 0) {
    return (
      <button type="button" onClick={onPlus} aria-label={`Add ${name} to cart`} className={`press grid w-9 place-items-center ${skin}`}>
        <Icon name="plus" size={20} strokeWidth={2.5} />
      </button>
    );
  }
  return (
    <div className={`flex w-[76px] items-center justify-between ${skin}`}>
      <button type="button" onClick={onMinus} aria-label={`Remove one ${name}`} className="grid h-full w-[26px] place-items-center">
        <Icon name="minus" size={14} strokeWidth={2.8} />
      </button>
      <span key={quantity} className="tick text-[14px] font-semibold" aria-live="polite">
        {quantity}
      </span>
      <button type="button" onClick={onPlus} disabled={plusDisabled} aria-label={`Add one more ${name}`} className="grid h-full w-[26px] place-items-center disabled:opacity-40">
        <Icon name="plus" size={14} strokeWidth={2.8} />
      </button>
    </div>
  );
}

// Product card control. Simple products step their default pack. Products
// with packs/flavours/cuts/serving open the options sheet on "+"; "−" takes
// one off the most recently added choice (the cart shows each choice).
export function QuantityControl({ product }: { product: Product }) {
  const lines = useProductLines(product.id);
  const [open, setOpen] = useState(false);
  const total = lines.reduce((sum, line) => sum + line.quantity, 0);

  if (!needsChoice(product)) {
    const quantity = lines.find((line) => line.key === lineKey(product.id, defaultChoice(product)))?.quantity ?? 0;
    return (
      <Stepper
        name={product.name}
        quantity={quantity}
        onMinus={() => changeQuantity(product, -1)}
        onPlus={() => changeQuantity(product, 1)}
        plusDisabled={quantity >= MAX_QUANTITY_PER_ITEM || !product.available}
      />
    );
  }

  return (
    <>
      <Stepper name={product.name} quantity={total} onMinus={() => lines.length && changeLine(lines[lines.length - 1].key, -1)} onPlus={() => setOpen(true)} />
      {open && <OptionsSheet product={product} onClose={() => setOpen(false)} />}
    </>
  );
}

// Cart/checkout row: steps exactly one line (one choice).
export function LineControl({ lineKey: key }: { lineKey: string }) {
  const line = useLine(key);
  if (!line) return null;
  return (
    <Stepper
      name={[line.product.name, choiceLabel(line.product, line.choice)].filter(Boolean).join(", ")}
      quantity={line.quantity}
      onMinus={() => changeLine(key, -1)}
      onPlus={() => changeLine(key, 1)}
      plusDisabled={line.quantity >= MAX_QUANTITY_PER_ITEM}
    />
  );
}
