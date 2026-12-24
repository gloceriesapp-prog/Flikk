import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { getMe, getOrders, type OrderSummary } from "@/lib/api";
import { formatRupees } from "@/lib/pricing";
import { Notice } from "@/components/layout/Notice";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Your orders — Gloceries" };

const STATUS: Record<string, { label: string; tone: string }> = {
  placed: { label: "Order placed", tone: "bg-action-soft text-action" },
  packed: { label: "Packed", tone: "bg-action-soft text-action" },
  out_for_delivery: { label: "Out for delivery", tone: "bg-lime-soft text-lime-deep" },
  delivered: { label: "Delivered", tone: "bg-success/10 text-success" },
  cancelled: { label: "Cancelled", tone: "bg-danger/10 text-danger" },
  failed: { label: "Failed", tone: "bg-danger/10 text-danger" },
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

// Last 20 orders of the signed-in customer (same GET /orders as the app).
export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ placed?: string }> }) {
  const [{ placed }, me] = await Promise.all([searchParams, getMe().catch(() => null)]);
  const orders = me ? await getOrders().catch(() => null) : [];

  return (
    <main className="min-h-dvh bg-surface">
      <PageHeader title="Your orders" />
      {!me ? (
        <Notice icon="🧾" title="Login to see your orders" body="Track, reorder and get help with past orders.">
          <Link href="/login?next=/orders" className="press mt-6 inline-flex h-11 items-center rounded-xl bg-action px-6 text-[14px] font-bold text-white">
            Login
          </Link>
        </Notice>
      ) : orders === null ? (
        <Notice icon="📶" title="Couldn't load your orders" body="Check your connection and try again." />
      ) : orders.length === 0 ? (
        <Notice icon="🛒" title="No orders yet" body="Your orders will show up here.">
          <Link href="/" className="press mt-6 inline-flex h-11 items-center rounded-xl bg-action px-6 text-[14px] font-bold text-white">
            Start shopping
          </Link>
        </Notice>
      ) : (
        <ul className="space-y-3 p-4">
          {placed && (
            <li role="status" className="rise flex items-center gap-3 rounded-2xl bg-success/10 p-4">
              <span className="text-[22px]">🎉</span>
              <span>
                <b className="block text-[15px] text-success">Order placed!</b>
                <span className="text-[13px] text-ink-3">The shop is packing it now. We&apos;ll keep this page updated.</span>
              </span>
            </li>
          )}
          {groupByTrip(orders).map((group) => (
            <OrderCard key={group[0].trip_id ?? group[0].id} group={group} />
          ))}
        </ul>
      )}
    </main>
  );
}

// A multi-shop trip comes back as one row per shop: show it as one card.
function groupByTrip(orders: OrderSummary[]): OrderSummary[][] {
  const groups = new Map<string, OrderSummary[]>();
  for (const order of orders) {
    const key = order.trip_id ?? order.id;
    groups.set(key, [...(groups.get(key) ?? []), order]);
  }
  return [...groups.values()];
}

function OrderCard({ group }: { group: OrderSummary[] }) {
  const order = group[0];
  const trip = order.trip_id ?? null;
  const status = STATUS[group.find((o) => o.status !== "cancelled")?.status ?? order.status] ?? { label: order.status, tone: "bg-mist text-ink-3" };
  const items = group.flatMap((o) => o.order_items ?? []);
  const count = items.reduce((n, item) => n + item.quantity, 0);
  const total = trip ? (order.trips?.total ?? group.reduce((n, o) => n + o.total, 0)) : order.total;
  const shops = group.map((o) => o.stores?.name ?? "Local store").join(" + ");
  return (
    <li className="rounded-2xl border border-line bg-white">
      <Link href={trip ? `/orders/${trip}?kind=trip` : `/orders/${order.id}`} className="block p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[15.5px] leading-5 font-bold tracking-[-0.02em]">{shops}</p>
          <p className="mt-0.5 text-[12.5px] text-ink-3">
            {order.order_number ? `#${order.order_number} · ` : ""}
            {when(order.placed_at)}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold ${status.tone}`}>{status.label}</span>
      </div>
      <div className="mt-3 flex items-center justify-between">
        <div className="flex -space-x-2.5">
          {items.slice(0, 4).map((item, i) => {
            const src = item.product_image_at_order ?? item.products?.image_url;
            return (
              <span key={i} className="relative h-9 w-9 overflow-hidden rounded-full border-2 border-white bg-tile ring-1 ring-line">
                {src && <Image src={src} alt="" fill sizes="36px" className="object-contain p-1" />}
              </span>
            );
          })}
        </div>
        <p className="text-[13px] text-ink-3">
          {count} {count === 1 ? "item" : "items"} · <b className="text-[15px] text-ink">{formatRupees(total)}</b>
        </p>
      </div>
      </Link>
    </li>
  );
}
