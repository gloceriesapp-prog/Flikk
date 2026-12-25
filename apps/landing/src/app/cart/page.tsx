import { PageBar } from '@/features/commerce/common/PageBar';
import { ShopHeader } from '@/features/commerce/ShopHeader';
import { CartView } from '@/features/commerce/CartView';
export const metadata = { title: 'Cart', robots: { index: false, follow: false } };
export default function CartPage() {
  return (
    <>
      <ShopHeader />
      <main className="web-commerce web-checkout">
        <PageBar title="Cart" />
        <CartView />
      </main>
    </>
  );
}
