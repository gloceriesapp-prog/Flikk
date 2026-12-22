import { Suspense } from 'react';
import { ShopHeader } from '@/features/commerce/ShopHeader';
import { Storefront } from '@/features/commerce/Storefront';
export const metadata = { title: 'Shop groceries online' };
export default function ShopPage() {
  return (
    <>
      <ShopHeader />
      <main className="web-commerce">
        <Suspense fallback={<p>Loading shop…</p>}>
          <Storefront />
        </Suspense>
      </main>
    </>
  );
}
