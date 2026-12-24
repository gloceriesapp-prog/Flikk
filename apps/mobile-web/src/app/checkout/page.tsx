import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentPin, getAddresses, getMe, getOnboarding, getPaymentAvailability } from "@/lib/api";
import { CheckoutScreen } from "@/components/checkout/CheckoutScreen";

export const metadata: Metadata = { title: "Checkout — Gloceries" };

export default async function CheckoutPage() {
  const me = await getMe().catch(() => null);
  if (!me) redirect("/login?next=/checkout");
  // A new customer who skipped setup finishes it first (the app gates the same way).
  if ((await getOnboarding().catch(() => null))?.required) redirect("/welcome?next=/checkout");
  const [addresses, payments, pin] = await Promise.all([
    getAddresses().catch(() => []),
    getPaymentAvailability().catch(() => ({ online: false, cod: true, min_order_value: 0, upi_intent: false })),
    currentPin(),
  ]);
  return <CheckoutScreen me={me} addresses={addresses} payments={payments} pin={pin} />;
}
