import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentPin, getAddresses, getMe } from "@/lib/api";
import { AddressBook } from "@/components/account/AddressBook";

export const metadata: Metadata = { title: "Saved addresses — Gloceries" };

export default async function AddressesPage() {
  const me = await getMe().catch(() => null);
  if (!me) redirect("/login?next=/account/addresses");
  const [addresses, pin] = await Promise.all([getAddresses().catch(() => null), currentPin()]);
  return <AddressBook initial={addresses} name={me.name ?? ""} pin={pin} />;
}
