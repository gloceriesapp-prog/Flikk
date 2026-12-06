import Navbar from '@/components/navbar/Navbar';
import GloceriesHero from '@/components/hero/GloceriesHero';
import BrandShowcase from '@/components/brands/BrandShowcase';
import NearbyStores from '@/components/stores/NearbyStores';
import AppDownloadBanner from '@/components/download/AppDownloadBanner';
import { Suspense } from 'react';
import AreaStripFromQuery from '@/components/location/AreaStripFromQuery';
import Footer from '@/components/footer/Footer';
import JsonLd from '@/components/seo/JsonLd';
import { mobileAppSchema } from '@/lib/seo/schema';
import { HomeShopShelves } from '@/features/commerce/HomeShopShelves';

// The marketing shell remains cacheable; shopping shelves use the current pin.
export const revalidate = 300;
export default function Home() {
  return (
    <div className="min-h-screen bg-white flex flex-col justify-between relative">
      <Navbar />
      <JsonLd data={mobileAppSchema()} />
      <main>
        <Suspense fallback={null}>
          <AreaStripFromQuery />
        </Suspense>
        <GloceriesHero />
        <HomeShopShelves />
        <BrandShowcase />
        <NearbyStores />
        <AppDownloadBanner />
      </main>
      <Footer />
    </div>
  );
}
