import type { Metadata } from "next";
import { getDeliverySettings } from "@/lib/api";
import { SearchScreen } from "@/components/search/SearchScreen";

export const metadata: Metadata = { title: "Search — Gloceries" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [{ q }, settings] = await Promise.all([searchParams, getDeliverySettings().catch(() => null)]);
  return <SearchScreen initialQuery={q?.slice(0, 80) ?? ""} etaMinutes={settings?.estimatedDeliveryMinutes} />;
}
