export interface EventProps {
  app_open: Record<string, never>;
  location_set: { source: 'device' | 'manual' };
  product_view: { product_id: string };
  add_to_cart: { product_id: string; quantity: number };
  checkout_start: { method: PaymentKind; items: number };
  payment_success: { method: PaymentKind };
  payment_failed: { method: PaymentKind; reason: string };
  order_delivered: { method: PaymentKind };
  reorder: { items: number };
}
export type PaymentKind = 'cod' | 'online';
export type EventName = keyof EventProps;
export type ClientEventName = Exclude<EventName, 'order_delivered'>;
export declare const EVENTS: Record<EventName, Record<string, 'uuid' | 'count' | 'word'>>;
export declare const EVENT_NAMES: EventName[];
export declare const CLIENT_EVENT_NAMES: ClientEventName[];
/** Keeps only the declared props that have a valid value. */
export declare function cleanProps(name: string, props: unknown): Record<string, string | number>;
