// Order/trip tracking rules for the website. Pure, so they can be tested.
// The status values and cancel window follow the backend state machine
// (backend/src/lib/orderStateMachine.ts): cancelled only from placed/packed.

export type OrderStatus = "placed" | "packed" | "out_for_delivery" | "delivered" | "cancelled" | "failed";

// One shop's order (a trip has several). Fields from GET /orders/:id,
// GET /trips/:id (orders[]) and the /live endpoints.
export interface Leg {
  id: string;
  status: OrderStatus;
  order_number?: string | number | null;
  placed_at?: string | null;
  packed_at?: string | null;
  picked_up_at?: string | null;
  delivered_at?: string | null;
  estimated_delivery_at?: string | null;
  cancel_reason?: string | null;
  refund_status?: string | null;
  sla_prompted_at?: string | null;
  payment_method?: string | null;
  total?: number | null;
  stores?: { name: string } | null;
  riders?: { name: string; phone: string } | null;
  order_items?: { quantity: number; unit_price_at_order?: number; unit_at_order?: string | null; product_name_at_order?: string | null; products?: { name: string } | null }[];
}

export const STAGES: { status: OrderStatus; label: string }[] = [
  { status: "placed", label: "Order placed" },
  { status: "packed", label: "Packed" },
  { status: "out_for_delivery", label: "On the way" },
  { status: "delivered", label: "Delivered" },
];

const RANK: Record<OrderStatus, number> = { placed: 0, packed: 1, out_for_delivery: 2, delivered: 3, cancelled: -1, failed: -1 };

export const isCancellable = (status: OrderStatus) => status === "placed" || status === "packed";
export const isTerminal = (status: OrderStatus) => status === "delivered" || status === "cancelled" || status === "failed";

// The status the shopper sees for the whole delivery. A trip moves at the
// pace of its slowest shop that is still going; all cancelled = cancelled.
export function overallStatus(legs: Leg[]): OrderStatus {
  const going = legs.filter((l) => l.status !== "cancelled");
  if (going.length === 0) return "cancelled";
  if (going.some((l) => l.status === "failed")) return "failed";
  return going.reduce((slowest, l) => (RANK[l.status] < RANK[slowest] ? l.status : slowest), going[0].status);
}

// Same rule as the app's TrackOrderScreen: an order while placed/packed; a
// trip while some shop can still cancel and none has moved past that window.
export function canCancel(legs: Leg[]): boolean {
  return legs.some((l) => isCancellable(l.status)) && legs.every((l) => isCancellable(l.status) || l.status === "cancelled");
}

// The late-order prompt: the SLA job flagged a shop that hasn't handed over.
export const delayedLeg = (legs: Leg[]) => legs.find((l) => l.sla_prompted_at && isCancellable(l.status) && !l.picked_up_at) ?? null;

// Live polls return only status/timing fields; keep everything else.
export function mergeLive(legs: Leg[], live: Partial<Leg>[]): Leg[] {
  return legs.map((leg) => {
    const update = live.find((row) => row.id === leg.id);
    return update ? { ...leg, ...update } : leg;
  });
}

export const CANCEL_REASONS = ["Ordered by mistake", "Changed my mind", "Taking too long", "Found it cheaper elsewhere", "Other"];
