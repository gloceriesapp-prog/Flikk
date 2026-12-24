'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BagIcon, CartIcon, SearchIcon, TruckIcon } from '@/components/icons/iconly';
import { useWebCart } from '../CommerceProvider';

const TABS = [
  { href: '/', label: 'Home', Icon: BagIcon },
  { href: '/categories', label: 'Categories', Icon: SearchIcon },
  { href: '/orders', label: 'Orders', Icon: TruckIcon },
  { href: '/checkout', label: 'Cart', Icon: CartIcon },
];
// Product and cart pages have their own bottom action, so they get no tabs.
const SHOWN_ON = ['/', '/shop', '/categories', '/orders'];

export function BottomNav() {
  const pathname = usePathname();
  const { lines } = useWebCart();
  if (!SHOWN_ON.includes(pathname)) return null;
  const count = lines.reduce((total, line) => total + line.quantity, 0);
  return (
    <nav className="shop-tabbar" aria-label="Shop">
      {TABS.map(({ href, label, Icon }) => (
        <Link key={href} href={href} aria-current={pathname === href ? 'page' : undefined}>
          <Icon size={22} />
          {label}
          {href === '/checkout' && count > 0 && <b>{count}</b>}
        </Link>
      ))}
    </nav>
  );
}
