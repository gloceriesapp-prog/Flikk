// Where and to whom the rider delivers: the address frozen at checkout
// (orders.delivery_address_at_order, migrations 087/20261011000000) - the
// exact map pin the customer chose, the address they typed, landmark,
// instructions, and the recipient (recipient name/phone, or the account's).
// A later edit or delete of the saved address never moves a placed order.
// Only orders older than the snapshot fall back to the live saved address.

type Snapshot = {
  line1?: string | null; landmark?: string | null; map_address?: string | null;
  recipient_name?: string | null; recipient_phone?: string | null; delivery_instructions?: string | null;
  latitude?: number | string | null; longitude?: number | string | null;
};
type Live = { line1?: string | null; landmark?: string | null; latitude?: number | null; longitude?: number | null; delivery_instructions?: string | null; map_address?: string | null };
type Contact = { name?: string | null; phone?: string | null };

const num = (value: unknown) => {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null;
};

export function withOrderDropAddress<T extends { delivery_address_at_order?: unknown; addresses?: unknown; users?: unknown }>(row: T) {
  const { delivery_address_at_order: raw, ...rest } = row;
  const snapshot = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Snapshot : null;
  if (!snapshot) return rest as Omit<T, 'delivery_address_at_order'>;
  const account = (row.users ?? null) as Contact | null;
  const live = (row.addresses ?? null) as Live | null;
  return {
    ...rest,
    addresses: {
      line1: snapshot.line1 ?? live?.line1 ?? '',
      landmark: snapshot.landmark ?? null,
      map_address: snapshot.map_address ?? null,
      delivery_instructions: snapshot.delivery_instructions ?? null,
      latitude: num(snapshot.latitude),
      longitude: num(snapshot.longitude),
    },
    // The person at the door: who the order is for, not always the account holder.
    users: {
      name: snapshot.recipient_name?.trim() || account?.name || null,
      phone: snapshot.recipient_phone?.trim() || account?.phone || null,
    },
  } as Omit<T, 'delivery_address_at_order'>;
}
