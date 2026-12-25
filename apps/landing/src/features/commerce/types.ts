// Public DTOs from the existing customer API. Money is always quoted on the server.
import type { OrderDetail, OrderRow, Quote as ApiQuote, TripRow } from '../../../../../packages/shared/schemas/types';
export interface Variant {
  id: string;
  unit_type: string;
  quantity: number;
  price: number;
  original_price: number | null;
  is_default: boolean;
  stock_quantity?: number | null;
}
export interface Product {
  id: string;
  store_id: string;
  name: string;
  category: string;
  unit?: string;
  price: number;
  original_price: number | null;
  image_url: string | null;
  extra_image_urls?: string[] | null;
  description?: string | null;
  is_in_stock?: boolean;
  stock_status?: string;
  stock_quantity?: number | null;
  stock_tracking_enabled?: boolean;
  cut_options_enabled?: boolean;
  preorder_enabled?: boolean;
  is_veg?: boolean | null;
  product_variants: Variant[];
  product_options?: {
    id: string;
    name: string;
    image_url?: string | null;
    extra_image_urls?: string[] | null;
    is_available: boolean;
    stock_quantity?: number | null;
    // This flavour's own sizes; absent = the product's sizes.
    packs?: Variant[];
    customer_prices?: Record<string, { price: number; original_price?: number | null }>;
  }[];
  serving_options?: string[];
  stores?: { name: string } | null;
}
export interface CartLine {
  key: string;
  product_id: string;
  store_id: string;
  name: string;
  image: string | null;
  variant_id: string | null;
  unit: string;
  quantity: number;
  price: number;
  /** For display: the struck-through price and the shop's name. */
  mrp?: number;
  shop?: string;
  cut_size?: 'small' | 'medium' | 'large';
  option_id?: string;
  serving?: string;
}
export interface Address {
  id: string;
  label: string;
  line1: string;
  map_address: string | null;
  landmark: string | null;
  recipient_name: string;
  recipient_phone: string | null;
  latitude: number | null;
  longitude: number | null;
  is_default: boolean;
}
export interface Account {
  phone: string;
  name: string | null;
}
export interface Onboarding {
  required: boolean;
  step: 'name' | 'age' | 'complete';
  name: string | null;
  age: number | null;
}
// Quote and order shapes: packages/shared/schemas. Order is the part this site
// reads from GET /orders, GET /orders/:id and GET /trips/:id, so a key that any
// of the three leaves out is optional.
export type Quote = Pick<ApiQuote, 'token' | 'expiresAt' | 'items' | 'bill'> & Partial<Pick<ApiQuote, 'minimumOrder'>>;
export type Target = { orderId: string; tripId?: never } | { tripId: string; orderId?: never };
export interface PaymentOrder {
  keyId: string;
  providerOrderId: string;
  amountPaise: number;
  currency: string;
  expiresAt: string;
  environment: 'sandbox' | 'production';
}
export interface Recovery {
  state: 'paid' | 'unpaid' | 'pending' | 'reconciling' | 'expired' | 'cancelled';
  record: { id: string; total: number; status: string; provider_payment_id: string | null };
}
type Line = Pick<OrderDetail['order_items'][number], 'quantity' | 'unit_price_at_order'> &
  Partial<Pick<OrderDetail['order_items'][number], 'id' | 'unit_at_order'>> & { products?: { name: string } | null };
export interface Order extends Pick<OrderRow, 'id' | 'total'>,
  Partial<Pick<OrderRow, 'order_number' | 'payment_method' | 'provider_payment_id' | 'placed_at' | 'estimated_delivery_minutes' | 'refund_status'>>,
  Partial<Pick<TripRow, 'created_at'>> {
  status: OrderRow['status'] | TripRow['status'];
  stores?: { name: string } | null;
  riders?: Pick<NonNullable<OrderDetail['riders']>, 'name' | 'phone'> | null;
  order_items?: Line[];
  orders?: Order[];
}
