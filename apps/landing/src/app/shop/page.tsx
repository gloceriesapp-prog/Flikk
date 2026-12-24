import { Suspense } from 'react';
import { ShopHeader } from '@/features/commerce/ShopHeader';
import { ShopView } from '@/features/commerce/catalogue/ShopView';
export const metadata = { title: 'Shop groceries online' };
export default function ShopPage() {
  return (
    <>
      <ShopHeader />
      <main className="web-commerce">
        <Suspense fallback={<p>Loading shop…</p>}>
          <ShopView />
        </Suspense>
      </main>
    </>
  );
}
