'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRightIcon } from '@/components/icons/iconly';
import { useWebCart } from '../CommerceProvider';
import { useCartEstimate } from './useCartEstimate';
import { openCartDrawer } from './openCartDrawer';

/** "View Cart" bar along the bottom: phones, and laptop pages without the header cart. */
export function CartBar() {
  const pathname = usePathname();
  const { lines, ready } = useWebCart();
  const { total } = useCartEstimate();
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  if (!ready || !count || pathname === '/cart' || pathname === '/payment' || pathname === '/orders' || pathname === '/rider') return null;
  const items = `${count} ${count === 1 ? 'item' : 'items'}`;
  return (
    <Link href="/cart" onClick={openCartDrawer} className="shop-cartbar shop-viewcart" aria-label={`View cart, ${items}`}>
      <span>
        {items}
        {total && <> | {total}</>}
      </span>
      <b className="inline-flex items-center gap-1">
        View Cart <ChevronRightIcon size={18} strokeWidth={2} />
      </b>
    </Link>
  );
}
