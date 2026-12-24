import type { Metadata } from "next";
import { currentPin, getDeliverySettings, getMe } from "@/lib/api";
import { CartScreen } from "@/components/cart/CartScreen";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Your cart — Gloceries" };

export default async function CartPage() {
  const [settings, pin, me] = await Promise.all([getDeliverySettings().catch(() => null), currentPin(), getMe().catch(() => null)]);
  if (!settings) {
    return (
      <main>
        <PageHeader title="Your cart" />
        <Notice icon="📶" title="Couldn't load delivery charges" body="Your cart is saved. Check your connection and try again." />
      </main>
    );
  }
  return <CartScreen rules={settings} etaMinutes={settings.estimatedDeliveryMinutes} pin={pin} signedIn={me !== null} />;
}
