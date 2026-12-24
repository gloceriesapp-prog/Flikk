import { ShopHeader } from '@/features/commerce/ShopHeader';
import { ProductDetail } from '@/features/commerce/product/ProductDetail';

export const metadata = { title: 'Product' };

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <>
      <ShopHeader />
      <main className="web-commerce">
        <ProductDetail id={id} />
      </main>
    </>
  );
}
