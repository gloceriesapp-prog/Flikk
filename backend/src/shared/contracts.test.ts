// The API contract: real route handlers run against a fake database, and what
// they send must parse with packages/shared/schemas (the types the apps use).
// If one fails, the backend and the apps disagree: fix the route, or change
// the schema and every app that reads it.
import type { RequestHandler, Response, Router } from 'express';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import type { AuthedRequest } from '../middleware/auth.js';

vi.mock('../db/supabase.js', async () => ({ supabase: (await import('../../tests/fakeDatabase.js')).fakeSupabase }));
vi.mock('../middleware/auth.js', () => ({ requireAuth: vi.fn(), requireReadAuth: vi.fn(), requireRole: () => vi.fn(), requireApproved: vi.fn(), requireActivePartner: vi.fn() }));
vi.mock('../payments/newOrderPush.js', () => ({ notifyStoresOfNewOrder: vi.fn() }));

import { dbRow, db } from '../../tests/fakeDatabase.js';
import { affiliatesRouter } from '../routes/affiliates.js';
import { appConfigRouter } from '../routes/appConfig.js';
import { checkoutRouter } from '../routes/checkout.js';
import { ordersRouter } from '../routes/orders.js';
import { tripsRouter } from '../routes/trips.js';
import * as schemas from '../../../packages/shared/schemas/index.js';
import { renderTypes } from '../../../packages/shared/schemas/generate-types.mjs';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const CUSTOMER = uuid(1), ADDRESS = uuid(2), ZONE = uuid(3), SHOP_A = uuid(4), SHOP_B = uuid(5), RICE = uuid(6), MILK = uuid(7), RICE_PACK = uuid(8), MILK_PACK = uuid(9);
const ORDER = uuid(10), TRIP = uuid(11), RIDER = uuid(12), ATTEMPT = uuid(13), SLOT = uuid(14);
const AT = '2026-12-23T06:30:00+00:00'; // noon in India

// Runs one route (its own guards removed) and returns the JSON a phone gets.
async function call(router: Router, method: 'get' | 'post', path: string, req: Record<string, unknown> = {}) {
  const layers = router.stack as unknown as { route?: { path: string; methods: Record<string, boolean>; stack: { handle: RequestHandler }[] } }[];
  const route = layers.find((layer) => layer.route?.path === path && layer.route.methods[method])?.route;
  if (!route) throw new Error(`No route ${method} ${path}`);
  let status = 200;
  let body: unknown;
  let failure: unknown;
  const res = { status: (code: number) => { status = code; return res; }, set: () => res, setHeader: () => res, json: (value: unknown) => { body = value; return res; } };
  await route.stack.at(-1)!.handle({ body: {}, params: {}, query: {}, get: () => undefined, user: { id: CUSTOMER, role: 'customer' }, ...req } as unknown as AuthedRequest,
    res as unknown as Response, (error?: unknown) => { failure = error; });
  if (failure) throw failure;
  return { status, body: JSON.parse(JSON.stringify(body)) as unknown };
}
function matches<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
  const result = schema.safeParse(body);
  if (!result.success) throw new Error(result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n'));
  return result.data;
}
// Keys a response sends that its schema does not name.
const undeclared = (schema: z.ZodObject, body: unknown) => Object.keys(body as object).filter((key) => !(key in schema.shape)).sort();

const pack = (id: string, product_id: string, price: number, mrp: number) => dbRow('product_variants', { id, product_id, unit_type: 'kg', quantity: 1, price, original_price: mrp, is_default: true, stock_quantity: 50, platform_markup: 2 });
const product = (id: string, store_id: string, name: string, packs: unknown[]) => dbRow('products', { id, store_id, name, category: 'Grocery', unit: '1 kg', price: 40, is_in_stock: true,
  approval_status: 'approved', stock_status: 'in_stock', stock_tracking_enabled: true, stock_quantity: 50, slot_delivery: 'none', serving_options: [], product_variants: packs, product_options: [] });
const shop = (id: string) => dbRow('stores', { id, zone_id: ZONE, name: 'Shop', is_active: true, open_time: '06:00', close_time: '23:00', lat: 13.22, lng: 74.74, avg_prep_minutes: 10 });
const orderRow = (values = {}) => dbRow('orders', { id: ORDER, order_number: 'GLO-1', customer_id: CUSTOMER, store_id: SHOP_A, address_id: ADDRESS, status: 'placed', item_total: 42, delivery_fee: 20,
  handling_fee: 5, total: 67, commission_amount: 2.4, store_item_total: 40, payment_method: 'cod', payment_provider: 'razorpay', refund_status: 'none', placed_at: AT, reservation_expires_at: AT,
  reservation_release_after: AT, seller_snapshot: { name: 'Shop', address: 'Kaup' }, ...values });
const itemRow = dbRow('order_items', { id: uuid(20), order_id: ORDER, product_id: RICE, variant_id: RICE_PACK, quantity: 1, unit_price_at_order: 42, store_unit_price_at_order: 40, unit_at_order: '1 kg',
  variant_mrp_at_order: 50, product_name_at_order: 'Rice', products: dbRow('products', { name: 'Rice', unit: '1 kg' }) });
const tripRow = (values = {}) => dbRow('trips', { id: TRIP, customer_id: CUSTOMER, address_id: ADDRESS, status: 'placed', item_total: 84, delivery_fee: 35, handling_fee: 5, total: 124, payment_provider: 'razorpay', created_at: AT, ...values });
const address = dbRow('addresses', { id: ADDRESS, user_id: CUSTOMER, zone_id: ZONE, label: 'Home', line1: 'House 1', recipient_name: 'Test', latitude: 13.221, longitude: 74.741 });

const welcomeStep = { step: 1, type: 'flat_off', amount: 50, giftItem: null, minCart: 500, validDays: 7, state: 'current', unlockedAt: AT, expiresAt: null, reserved: false };
const cart = [{ product_id: RICE, variant_id: RICE_PACK, quantity: 2 }];
const tripCart = [...cart, { product_id: MILK, variant_id: MILK_PACK, quantity: 1 }];

beforeAll(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date(AT) }); vi.stubEnv('WELCOME_DELIVERY_ENABLED', 'true'); });
afterAll(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });
beforeEach(() => {
  db.writes = [];
  db.rows = {
    products: [product(RICE, SHOP_A, 'Rice', [pack(RICE_PACK, RICE, 40, 50)]), product(MILK, SHOP_B, 'Oil', [pack(MILK_PACK, MILK, 25.5, 30)])],
    stores: [shop(SHOP_A), shop(SHOP_B)],
    addresses: [address],
    zones: [dbRow('zones', { id: ZONE, is_active: true })],
    delivery_settings: [dbRow('delivery_settings', { flat_delivery_fee: 20, handling_fee: 5, extra_stop_fee: 15, free_delivery_threshold: 500, default_delivery_radius_km: 12, road_distance_factor: 1.4,
      max_store_spread_km: 2, delivery_fee_tiers: [{ up_to_km: 3, fee: 25 }], ordering_opens_minute: 360, ordering_closes_minute: 1350 })],
    platform_settings: [dbRow('platform_settings', { commission_rate: 0.06, cod_enabled: true, online_payments_enabled: true, min_order_value: 0,
      checkout_enabled: true, welcome_offer_enabled: true, affiliates_enabled: true, festival_enabled: true })],
    preorder_slots: [dbRow('preorder_slots', { id: SLOT, label: '4 PM - 6 PM', starts_minute: 960, ends_minute: 1080, kind: 'fish', is_active: true })],
    riders: [dbRow('riders', { user_id: RIDER, name: 'Rider', phone: '0000000000' })],
  };
  db.rpc = {
    checkout_eligibility_version: 1,
    store_commission_rates: [],
    welcome_ladder_status: { status: 'active', version: 1, steps: [welcomeStep], current: welcomeStep, ladderExpiresAt: null, showCompletion: false, budgetLeft: null },
    create_checkout_attempt: ({ p_kind }: { p_kind: string }) => ({ result: p_kind === 'order' ? orderRow() : tripRow(), replayed: false }),
    close_checkout_attempt: { result: null, kind: 'order' },
    cancel_customer_trip: { outcome: 'cancelled', shops: [{ order_id: ORDER, store_name: 'Shop', status: 'cancelled', outcome: 'cancelled', refund_status: 'none' }] },
  };
});

const quoteFor = async (items: unknown[], extra = {}) => (await call(checkoutRouter, 'post', '/quote', { body: matches(schemas.quoteRequestSchema, { items, address_id: ADDRESS, ...extra }) })).body;

describe('checkout', () => {
  it('POST /checkout/quote', async () => {
    const quote = matches(schemas.quoteSchema, await quoteFor(cart, { tip_amount: 20 }));
    expect(quote.bill).toMatchObject({ itemTotal: 84, originalItemTotal: 100, deliveryFee: 25, handlingFee: 5, tipAmount: 20, total: 134 });
    expect(quote.welcome).toMatchObject({ status: 'active', applied: null, shortfall: 416 });
    expect(quote.schedule?.slots).toHaveLength(1);
  });
  it('sends no undeclared keys beyond the known ones', async () => {
    // store_unit_price tells a customer our markup (docs/money-map.md,
    // "App and backend mismatches"). Do not add to these lists: declare the
    // key in the schema, or stop sending it.
    const quote = await quoteFor(cart) as { items: unknown[] };
    expect(undeclared(schemas.quoteItemSchema, quote.items[0])).toEqual(['store_unit_price']);
    expect(undeclared(schemas.quoteSchema, quote)).toEqual(['address']);
  });
  it('POST /checkout/estimate', async () => {
    const { body } = await call(checkoutRouter, 'post', '/estimate', { body: matches(schemas.estimateRequestSchema, { items: cart, lat: 13.22, lng: 74.74 }) });
    expect(matches(schemas.estimateSchema, body).bill.total).toBe(114);
  });
  it('POST /checkout/availability', async () => {
    const { body } = await call(checkoutRouter, 'post', '/availability', { body: { items: cart, address_id: ADDRESS } });
    expect(matches(schemas.cartAvailabilitySchema, body)).toMatchObject({ eligible: true, issues: [] });
  });
  it('checkout attempts: new id, lookup and close', async () => {
    matches(schemas.attemptIdSchema, (await call(checkoutRouter, 'post', '/attempt-id')).body);
    const lookup = () => call(checkoutRouter, 'get', '/attempts/:id', { params: { id: ATTEMPT } });
    expect(matches(schemas.checkoutAttemptSchema, (await lookup()).body)).toBeNull();
    for (const [kind, result] of [['order', orderRow()], ['trip', tripRow()], ['order', null]] as const) {
      db.rows.checkout_attempts = [dbRow('checkout_attempts', { fingerprint: 'f', kind, result, abandoned: result === null })];
      expect(matches(schemas.checkoutAttemptSchema, (await lookup()).body)?.kind).toBe(kind);
    }
    const input = { items: cart, store_id: SHOP_A, address_id: ADDRESS };
    matches(schemas.attemptClosedSchema, (await call(checkoutRouter, 'post', '/attempts/:id/close', { params: { id: ATTEMPT }, body: { kind: 'order', input } })).body);
  });
  it('GET /checkout/welcome-offer, active and with nothing on offer', async () => {
    const read = async () => matches(schemas.welcomeOfferSchema, (await call(checkoutRouter, 'get', '/welcome-offer')).body);
    const offer = await read();
    expect([offer.status, offer.current?.step]).toEqual(['active', 1]);
    db.rpc.welcome_ladder_status = null;
    expect((await read()).status).toBe('inactive');
    matches(schemas.retiredWelcomeSchema, (await call(checkoutRouter, 'get', '/welcome-delivery')).body);
  });
  it('the default welcome offer is a valid config', async () => {
    const { DEFAULT_WELCOME_OFFER } = await import('../../../packages/welcome-delivery/config.cjs');
    matches(schemas.welcomeOfferConfigSchema, { ...DEFAULT_WELCOME_OFFER });
  });
});

describe('orders', () => {
  it('POST /orders from a real signed quote', async () => {
    const { token } = await quoteFor(cart) as { token: string };
    const request = matches(schemas.createOrderRequestSchema, { attempt_id: ATTEMPT, quote_token: token, store_id: SHOP_A, address_id: ADDRESS, items: cart, payment_method: 'cod' });
    const { status, body } = await call(ordersRouter, 'post', '/', { body: request });
    expect(status).toBe(201);
    expect(matches(schemas.orderCreatedSchema, body).avg_prep_minutes).toBe(10);
  });
  it('GET /orders', async () => {
    db.rows.orders = [
      orderRow({ order_items: [itemRow], stores: shop(SHOP_A), trips: null }),
      orderRow({ trip_id: TRIP, status: 'delivered', delivered_at: AT, order_items: [itemRow], stores: shop(SHOP_A), trips: tripRow() }),
    ];
    const { body } = await call(ordersRouter, 'get', '/');
    expect(matches(schemas.orderListItemSchema.array(), body)).toHaveLength(2);
  });
  it('GET /orders/:id, with and without a rider', async () => {
    for (const rider_id of [null, RIDER]) {
      db.rows.orders = [orderRow({ rider_id, order_items: [itemRow], stores: shop(SHOP_A), addresses: address })];
      const { body } = await call(ordersRouter, 'get', '/:id', { params: { id: ORDER } });
      const order = matches(schemas.orderDetailSchema, body);
      expect(order.riders === null).toBe(rider_id === null);
      expect(order.order_items[0]?.products?.name).toBe('Rice');
    }
  });
});

describe('trips', () => {
  it('POST /trips from a real signed quote', async () => {
    const quote = matches(schemas.quoteSchema, await quoteFor(tripCart));
    expect(quote.bill).toMatchObject({ storeCount: 2, additionalShopFee: 15, deliveryFee: 40 });
    const request = matches(schemas.createTripRequestSchema, { attempt_id: ATTEMPT, quote_token: quote.token, address_id: ADDRESS, items: tripCart, payment_method: 'cod' });
    const { status, body } = await call(tripsRouter, 'post', '/', { body: request });
    expect(status).toBe(201);
    matches(schemas.tripRowSchema, body);
  });
  it('GET /trips/:id, with and without a refund', async () => {
    db.rows.trips = [tripRow({ addresses: address })];
    db.rows.orders = [orderRow({ trip_id: TRIP, order_items: [itemRow], stores: shop(SHOP_A) }), orderRow({ trip_id: TRIP, rider_id: RIDER, order_items: [itemRow], stores: shop(SHOP_B) })];
    const read = async () => matches(schemas.tripDetailSchema, (await call(tripsRouter, 'get', '/:id', { params: { id: TRIP } })).body);
    expect((await read()).cancellation_refund).toBeNull();
    db.rows.trip_refunds = [dbRow('trip_refunds', { status: 'completed', target_paise: 12450, refunded_paise: 12450 })];
    expect((await read()).cancellation_refund).toEqual({ status: 'completed', amount: 124.5, refunded_amount: 124.5 });
  });
  it('POST /trips/:id/cancel', async () => {
    const { body } = await call(tripsRouter, 'post', '/:id/cancel', { params: { id: TRIP }, body: { reason: 'Changed my mind' } });
    expect(matches(schemas.tripCancellationSchema, body).outcome).toBe('cancelled');
  });
});

describe('app config', () => {
  it('GET /app-config, empty and filled in', async () => {
    matches(schemas.appConfigSchema, (await call(appConfigRouter, 'get', '/')).body);
    db.rows.app_content = [dbRow('app_content', { terms_url: 'https://example.com', about_title: 'About', copy: { a: 'b' }, product_shadows_enabled: true })];
    db.rows.app_faqs = [dbRow('app_faqs', { id: uuid(30), question: 'Q', answer: 'A' })];
    db.rows.app_release_config = [dbRow('app_release_config', { app: 'customer', min_supported_version: '1.0.0', latest_version: '1.2.0', android_store_url: 'https://example.com', maintenance_message: 'Back soon' })];
    expect(matches(schemas.appConfigSchema, (await call(appConfigRouter, 'get', '/')).body)).toMatchObject({ copy: { a: 'b' }, release: { latestVersion: '1.2.0' }, faqs: [{ question: 'Q' }] });
  });
  it('GET /app-config/release/:app and /support/:app', async () => {
    for (const app of ['customer', 'partner', 'rider']) matches(schemas.appReleaseSchema, (await call(appConfigRouter, 'get', '/release/:app', { params: { app } })).body);
    for (const app of ['partner', 'rider']) matches(schemas.supportContactsSchema, (await call(appConfigRouter, 'get', '/support/:app', { params: { app } })).body);
  });
});

describe('affiliate links', () => {
  beforeEach(() => { db.rows.affiliates = [dbRow('affiliates', { id: uuid(40), name: 'Test Person', kind: 'person', phone: '+910000000000', status: 'active' })]; });
  it('GET /affiliate/:code', async () => {
    expect(matches(schemas.affiliateSchema, (await call(affiliatesRouter, 'get', '/:code', { params: { code: 'GKU234' } })).body).active).toBe(true);
    db.rows.affiliates = [];
    expect(matches(schemas.affiliateSchema, (await call(affiliatesRouter, 'get', '/:code', { params: { code: 'GKU234' } })).body)).toEqual({ active: false, inviter: null, kind: null });
  });
  it('POST /affiliate/click and /lead', async () => {
    const click = matches(schemas.affiliateClickRequestSchema, { code: 'GKU234', visitor: 'a'.repeat(64), source: 'qr', platform: 'android' });
    expect(matches(schemas.affiliateClickSchema, (await call(affiliatesRouter, 'post', '/click', { body: click })).body).counted).toBe(true);
    const lead = matches(schemas.affiliateLeadRequestSchema, { code: 'GKU234', phone: '9000000000' });
    matches(schemas.affiliateLeadSchema, (await call(affiliatesRouter, 'post', '/lead', { body: lead })).body);
    expect(db.writes.map((write) => write.table)).toEqual(['affiliate_clicks', 'affiliate_leads']);
  });
});

it('packages/shared/schemas/types.ts matches the schemas and the database columns', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  expect(readFileSync(join(__dirname, '../../../packages/shared/schemas/types.ts'), 'utf8'), 'stale: run pnpm schemas:types').toBe(renderTypes());
}, 30_000);
