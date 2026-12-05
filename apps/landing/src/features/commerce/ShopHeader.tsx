import Link from 'next/link';
export function ShopHeader() {
  return (
    <header className="web-shop-header">
      <Link href="/" className="web-wordmark">
        Gloceries<span>Fresh, local, at your door.</span>
      </Link>
      <nav aria-label="Shopping">
        <Link href="/shop">Shop</Link>
        <Link href="/orders">My orders</Link>
        <Link href="/checkout" className="web-primary">
          Cart
        </Link>
      </nav>
    </header>
  );
}
