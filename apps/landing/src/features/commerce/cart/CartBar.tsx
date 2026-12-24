'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CartIcon } from '@/components/icons/iconly';
import { useWebCart } from '../CommerceProvider';

/** Floating "View cart" bar. Shows a count only; totals come from the server at checkout. */
export function CartBar() {
  const pathname = usePathname();
  const { lines, ready } = useWebCart();
  const count = lines.reduce((total, line) => total + line.quantity, 0);
  if (!ready || !count || pathname === '/checkout' || pathname === '/orders') return null;
  const items = `${count} ${count === 1 ? 'item' : 'items'}`;
  return (
    <Link href="/checkout" className="shop-cartbar" aria-label={`View cart, ${items}`}>
      <span className="shop-cartbar-stack">
        {lines
          .slice(-3)
          .map((line) => (
            <span key={line.key} className="shop-cartbar-thumb">
              {line.image ? (
                <Image unoptimized src={line.image} alt="" fill sizes="40px" className="object-contain" />
              ) : (
                <CartIcon size={20} />
              )}
            </span>
          ))}
      </span>
      <span className="shop-cartbar-text">
        <strong>{items}</strong>
        <small>in your cart</small>
      </span>
      <b>Go to Cart</b>
    </Link>
  );
}
