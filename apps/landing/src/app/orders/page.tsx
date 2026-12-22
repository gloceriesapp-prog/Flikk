import { Suspense } from 'react';
import { ShopHeader } from '@/features/commerce/ShopHeader';
import { Orders } from '@/features/commerce/Orders';
export const metadata = { title: 'My orders', robots: { index: false, follow: false } };
export default function OrdersPage() {
  return (
    <>
      <ShopHeader />
      <main className="web-commerce web-checkout">
        <Suspense fallback={<p>Loading orders…</p>}>
          <Orders />
        </Suspense>
      </main>
    </>
  );
}
