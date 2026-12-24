import { PageBar } from '@/features/commerce/common/PageBar';
import { ShopHeader } from '@/features/commerce/ShopHeader';
import { Checkout } from '@/features/commerce/Checkout';
export const metadata = { title: 'Checkout', robots: { index: false, follow: false } };
export default function CheckoutPage() {
  return (
    <>
      <ShopHeader />
      <main className="web-commerce web-checkout">
        <PageBar title="Cart" />
        <Checkout />
      </main>
    </>
  );
}
