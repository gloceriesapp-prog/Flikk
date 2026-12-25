'use client';
import type { Product } from '../types';
import { formatRupees, isAvailable, packsOf, pricingOf, variantOf } from './model';

/** One card per pack size: size, price, struck MRP and the saving. */
export function UnitPicker({
  product,
  optionId,
  variantId,
  unit,
  onChange,
}: {
  product: Product;
  optionId: string | undefined;
  variantId: string | undefined;
  /** Shown when the product has no pack sizes of its own. */
  unit: string;
  onChange: (variantId: string) => void;
}) {
  const packs = packsOf(product, optionId);
  const cards = (packs.length ? packs : [undefined]).map((pack) => ({
    id: pack?.id ?? 'single',
    label: pack ? `${pack.quantity} ${pack.unit_type}` : unit,
    ...pricingOf(product, pack ?? variantOf(product, variantId, optionId), optionId),
    available: isAvailable(product, pack ?? variantOf(product, variantId, optionId), optionId),
  }));
  return (
    <fieldset className="pdp-units">
      <legend>Select unit</legend>
      {cards.map((card) => (
        <label key={card.id}>
          <input
            type="radio"
            name="unit"
            checked={cards.length === 1 || card.id === variantId}
            disabled={!card.available}
            onChange={() => card.id !== 'single' && onChange(card.id)}
          />
          <span>
            {card.discountPercent ? <em>{card.discountPercent}% OFF</em> : null}
            <b>{card.label}</b>
            <strong>{formatRupees(card.price)}</strong>
            {card.mrp ? <del>{formatRupees(card.mrp)}</del> : null}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
