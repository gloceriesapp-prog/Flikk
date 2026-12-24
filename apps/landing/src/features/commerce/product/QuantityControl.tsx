'use client';
import { MinusIcon, PlusIcon } from '@/components/icons/iconly';
import type { CartLine } from '../types';
import { useWebCart } from '../CommerceProvider';

/** "Add" until the line is in the cart, then a − n + stepper. */
export function QuantityControl({
  line,
  max,
  blocked = false,
  compact = false,
}: {
  line: CartLine;
  max: number;
  blocked?: boolean;
  /** A "+" button for product tiles. */
  compact?: boolean;
}) {
  const { lines, change } = useWebCart();
  const quantity = lines.find((item) => item.key === line.key)?.quantity ?? 0;
  if (!quantity)
    return (
      <button
        type="button"
        className={compact ? 'shop-add compact' : 'shop-add'}
        aria-label={compact ? `Add ${line.name}` : undefined}
        disabled={blocked}
        onClick={() => change(line, 1)}
      >
        {compact ? <PlusIcon size={20} /> : 'ADD'}
      </button>
    );
  return (
    <div className="shop-stepper">
      <button type="button" aria-label={`Remove one ${line.name}`} onClick={() => change(line, -1)}>
        <MinusIcon size={18} />
      </button>
      <span aria-live="polite">{quantity}</span>
      <button
        type="button"
        aria-label={`Add one ${line.name}`}
        disabled={quantity >= max}
        onClick={() => change(line, 1)}
      >
        <PlusIcon size={18} />
      </button>
    </div>
  );
}
