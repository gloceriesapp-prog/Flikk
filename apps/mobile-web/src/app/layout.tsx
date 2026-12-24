import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { getDeliverySettings } from "@/lib/api";
import { AppBanner } from "@/components/layout/AppBanner";
import { BottomNav } from "@/components/layout/BottomNav";
import { BottomStack } from "@/components/layout/BottomStack";
import { CartBar } from "@/components/cart/CartBar";
import "./globals.css";

const figtree = localFont({
  src: [
    { path: "./fonts/Figtree-Regular.ttf", weight: "400" },
    { path: "./fonts/Figtree-Medium.ttf", weight: "500" },
    { path: "./fonts/Figtree-SemiBold.ttf", weight: "600" },
    { path: "./fonts/Figtree-Bold.ttf", weight: "700" },
    { path: "./fonts/Figtree-ExtraBold.ttf", weight: "800" },
  ],
  variable: "--font-figtree",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Gloceries — groceries from your local stores",
  description: "Order groceries, fresh fish and daily essentials from stores near you, delivered in minutes.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [settings, requestHeaders] = await Promise.all([getDeliverySettings().catch(() => null), headers()]);
  const android = /android/i.test(requestHeaders.get("user-agent") ?? "");
  return (
    <html lang="en" className={figtree.variable}>
      <body className="font-sans antialiased">
        <div className="app-shell relative pb-[calc(var(--bottom-stack,64px)+16px)]">
          <AppBanner android={android} />
          {children}
          <BottomStack>
            {settings && <CartBar rules={settings} />}
            <BottomNav />
          </BottomStack>
        </div>
      </body>
    </html>
  );
}
