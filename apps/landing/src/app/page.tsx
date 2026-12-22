import Navbar from '@/components/navbar/Navbar';
import AppDownloadBanner from '@/components/download/AppDownloadBanner';
import { Suspense } from 'react';
import AreaStripFromQuery from '@/components/location/AreaStripFromQuery';
import Footer from '@/components/footer/Footer';
import JsonLd from '@/components/seo/JsonLd';
import { mobileAppSchema } from '@/lib/seo/schema';
import { HomeFeed } from '@/components/home/HomeFeed';
import '@/components/home/home.css';

// The marketing shell remains cacheable; the feed reads the current pin.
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
        <HomeFeed />
        <AppDownloadBanner />
      </main>
      <Footer />
    </div>
  );
}
