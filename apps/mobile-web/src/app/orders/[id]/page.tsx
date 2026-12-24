import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getMe, getTracking } from "@/lib/api";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";
import { OrderTracker } from "@/components/orders/OrderTracker";

export const metadata: Metadata = { title: "Track order — Gloceries" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string; placed?: string }> };

// One order, or one multi-shop trip (?kind=trip). Server-rendered from the
// detail read; the client then polls the /live endpoint for status changes.
export default async function TrackOrderPage({ params, searchParams }: Props) {
  const [{ id }, { kind, placed }] = await Promise.all([params, searchParams]);
  if (!UUID.test(id)) notFound();
  const target = kind === "trip" ? "trip" : "order";
  const me = await getMe().catch(() => null);
  if (!me) redirect(`/login?next=${encodeURIComponent(`/orders/${id}${target === "trip" ? "?kind=trip" : ""}`)}`);

  const tracking = await getTracking(target, id).catch(() => undefined);
  if (tracking === null) notFound();
  if (!tracking) {
    return (
      <main className="min-h-dvh bg-surface">
        <PageHeader title="Track order" />
        <Notice icon="📶" title="Couldn't load this order" body="Check your connection and try again." />
      </main>
    );
  }
  return <OrderTracker initial={tracking} justPlaced={placed === "1"} />;
}
