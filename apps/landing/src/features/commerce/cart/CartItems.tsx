'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useWebCart } from '../CommerceProvider';
import { QuantityControl } from '../product/QuantityControl';

/** The cart's lines, shown to guests and signed-in shoppers alike. */
export function CartItems({ disabled = false }: { disabled?: boolean }) {
  const { lines } = useWebCart();
  return (
    <section className="web-panel">
      <h2>Your items</h2>
      {lines.map((line) => (
        <div className="web-cart-line" key={line.key}>
          <span className="shop-line-thumb">
            {line.image ? (
              <Image unoptimized src={line.image} alt="" fill sizes="56px" className="object-contain" />
            ) : (
              line.name.slice(0, 1)
            )}
          </span>
          <div className="shop-line-text">
            <strong>{line.name}</strong>
            <small>
              {[
                line.unit,
                line.cut_size ? `${line.cut_size} pieces` : null,
                line.serving?.replaceAll('_', ' '),
              ]
                .filter(Boolean)
                .join(' · ')}
            </small>
          </div>
          <fieldset disabled={disabled}>
            <QuantityControl line={line} max={999} />
          </fieldset>
        </div>
      ))}
      <Link className="web-link" href="/shop">
        + Add more items
      </Link>
    </section>
  );
}
