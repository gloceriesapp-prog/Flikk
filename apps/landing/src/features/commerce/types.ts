// Public DTOs from the existing customer API. Money is always quoted on the server.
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
    is_available: boolean;
    stock_quantity?: number | null;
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
export interface Quote {
  token: string;
  expiresAt: number;
  minimumOrder?: { value: number; shortfall: number };
  items: {
    product_id: string;
    variant_id: string | null;
    store_id: string;
    quantity: number;
    unit_price_at_order: number;
    unit_at_order: string;
    cut_size?: string | null;
    option_id?: string | null;
    serving?: string | null;
  }[];
  bill: {
    itemTotal: number;
    originalItemTotal: number;
    deliveryFee: number;
    handlingFee: number;
    discountAmount: number;
    total: number;
    originalBaseDeliveryFee?: number;
    originalHandlingFee?: number;
    deliveryFeeShowFree?: boolean;
    handlingFeeShowFree?: boolean;
  };
}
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
export interface Order {
  id: string;
  order_number?: string;
  status: string;
  total: number;
  payment_method?: string;
  provider_payment_id: string | null;
  placed_at?: string;
  created_at?: string;
  estimated_delivery_minutes?: number | null;
  refund_status?: string;
  stores?: { name: string } | null;
  riders?: { name: string; phone: string } | null;
  order_items?: {
    id: string;
    quantity: number;
    unit_at_order?: string;
    unit_price_at_order: number;
    products?: { name: string } | null;
  }[];
  orders?: Order[];
}
