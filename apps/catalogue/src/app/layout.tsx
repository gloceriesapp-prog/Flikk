import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';

// Same Figtree faces the customer app bundles.
const figtree = localFont({
  src: [
    { path: './fonts/Figtree-Regular.ttf', weight: '400' },
    { path: './fonts/Figtree-Medium.ttf', weight: '500' },
    { path: './fonts/Figtree-SemiBold.ttf', weight: '600' },
    { path: './fonts/Figtree-Bold.ttf', weight: '700' },
  ],
  variable: '--font-figtree',
  display: 'swap',
});

export const metadata: Metadata = { title: 'Gloceries Catalogue', robots: { index: false, follow: false } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#000000' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={figtree.variable}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
