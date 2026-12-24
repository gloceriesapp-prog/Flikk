import { ShopHeader } from '@/features/commerce/ShopHeader';
import { CategoryDirectory } from '@/features/commerce/catalogue/CategoryDirectory';
import '@/components/home/home.css';

export const metadata = { title: 'Categories' };

export default function CategoriesPage() {
  return (
    <>
      <ShopHeader />
      <main className="home-feed">
        <CategoryDirectory />
      </main>
    </>
  );
}
