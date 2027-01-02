import { fulfilmentBill } from '../fulfilment/presentation.js';
import { receiptItems, withReceiptAddress } from '../customer-experience/receipt.js';
import { cancelCustomerTrip } from '../lib/tripCancellation.js';
import { tripRefundSummary } from '../payments/tripRefunds.js';
import { checkoutAttemptIdentity, findCheckoutAttempt, commitCheckoutAttempt } from '../lib/checkoutAttempts.js';
// Multi-store checkout — a cart spanning more than one store becomes one
// trip: one payment, one delivery fee, one real order per store (own
// store_id/order_items/status each), linked by a shared trip_id. See
// migrations/014_trips.sql's own note on why this exists (a single rider
// does one multi-stop pickup instead of the customer being blocked from
// buying from two stores at once).
//
// A single-store cart should keep using POST /orders (routes/orders.ts,
// unaffected by this file) — this route explicitly rejects a cart that
// only touches one store, so there's exactly one code path for that
// common case, not two that could quietly drift apart.

import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';
import { requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { confirmCheckoutQuote } from '../lib/checkoutQuoteService.js';
import { parseTip } from '../lib/checkoutQuote.js';
import { checkoutTransactionError } from '../lib/checkoutItems.js';
import type { CartItem } from '../lib/orderValidation.js';
import { groupPricedCartByStore } from '../lib/trips.js';
import { resolveAddressId } from '../lib/resolveAddress.js';
import { notifyStoresOfNewOrder } from '../payments/newOrderPush.js';
import { getStoreCommissions } from '../lib/commission.js';
import { assertPaymentMethodAvailable } from '../payments/availability.js';

export const tripsRouter = Router();

// Shared checkout quotes own delivery fees and additional-shop pickup fees.
// Commission remains server-only and is calculated separately for each leg.

interface CreateTripBody {
  attempt_id: string;
  address_id: string;
  quote_token: string;
  items: CartItem[];
  // Same promo contract as POST /orders (routes/orders.ts's own note) —
  // one code against the whole trip's item_total, re-validated here.
  promo_code?: string;
  // Same real distinction routes/orders.ts's own note documents — one
  // payment method for the whole trip, cascaded onto every leg's own
  // orders row (migrations/034_order_payment_method.sql's own
  // create_trip_orders update).
  payment_method?: 'cod' | 'online';
  preorder?: unknown;
}

tripsRouter.post('/', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    const body = req.body as CreateTripBody;
    if (!body.address_id || !body.items?.length) {
      throw new AppError(400, 'INVALID_TRIP', 'An address and items are required.');
    }

    if (body.payment_method != null && !['cod', 'online'].includes(body.payment_method)) throw new AppError(400, 'INVALID_PAYMENT_METHOD', 'Choose a valid payment method.');
    const tip = parseTip(req.body);
    const identity = checkoutAttemptIdentity(req.body, 'trip');
    const previous = await findCheckoutAttempt(req.user!.id, identity.id, identity.fingerprint);
    if (previous) { res.status(200).json(previous.result); return; }
    // Admin checkout settings (migration 117) with the env as hard kill.
    await assertPaymentMethodAvailable(body.payment_method ?? 'cod');
    const quote = await confirmCheckoutQuote(body.items, req.user!.id, body.quote_token, body.promo_code, undefined, body.address_id, tip, ...(req.get?.('X-Welcome-Device') ? [req.get('X-Welcome-Device')!] as [string] : []));
    const pricedItems = quote.items;
    const addressId = await resolveAddressId(req.user!.id, body);
    // Each store's commission: category rates (or its own rate), capped per order.
    // checkoutItems.ts already refuses a pre-order cart spanning shops; a
    // pre-order body here is a hand-crafted request.
    if (body.preorder != null) throw new AppError(400, 'PREORDER_MULTI_STORE', 'Pre-order from one shop at a time.');
    if (pricedItems.some((item) => item.slot_delivery === 'required'))
      throw new AppError(409, 'SLOT_ONE_SHOP', 'Pre-order fish is delivered at a chosen time from one shop. Remove items from other shops to book it.');
    const legs = groupPricedCartByStore(pricedItems, await getStoreCommissions(pricedItems));
    if (legs.length <= 1) {
      // Not an error a real customer can hit through the app (the cart
      // itself decides which endpoint to call based on how many distinct
      // stores are in it) — this only fires against a hand-crafted
      // request, so a plain 400 is enough; no need to silently fall
      // through to single-store behavior and blur the two paths.
      throw new AppError(400, 'SINGLE_STORE_CART', 'This cart only touches one store — use POST /orders instead.');
    }

    const { itemTotal, deliveryFee, discountAmount, handlingFee, total } = quote.bill;
    const promoCodeId = quote.promoCodeId;

    const { data: attempt, error: rpcErr } = await commitCheckoutAttempt(req.user!.id, identity, 'trip', {
      p_customer_id: req.user!.id,
      p_address_id: addressId,
      p_delivery_fee: deliveryFee,
      p_item_total: itemTotal,
      p_total: total,
      p_legs: legs.map((leg) => ({
        store_id: leg.storeId,
        item_total: leg.itemTotal,
        commission_amount: leg.commissionAmount,
        items: leg.items,
      })),
      p_promo_code_id: promoCodeId,
      p_discount_amount: discountAmount,
      p_payment_method: body.payment_method ?? 'cod',
      p_handling_fee: handlingFee,
      p_tip_amount: quote.bill.tipAmount,
      ...(quote.welcomeReservation ? { p_welcome: quote.welcomeReservation } : {}),
    });
    if (rpcErr) throw checkoutTransactionError(rpcErr.code);
    if (!attempt) throw new AppError(503, 'CHECKOUT_UNAVAILABLE', 'Please retry this checkout.');
    const trip = attempt.result;
    if (attempt.replayed) { res.status(200).json(trip); return; }

    // COD trips alert every store now, each with its own leg; online trips
    // alert once paid (settleCheckoutPayment), same rule as POST /orders.
    if ((body.payment_method ?? 'cod') === 'cod') void notifyStoresOfNewOrder({ tripId: trip.id });

    // Razorpay payment initiated by the caller once the trip id is
    // known — same separation POST /orders already documents (a second
    // external-service failure mode kept out of this handler).
    res.status(201).json(trip);
  } catch (err) {
    next(err);
  }
});

// GET /trips/:id — the combined view a customer's tracker/receipt needs:
// the trip's own one payment/delivery-fee total, plus every child order
// (each with its own real status/order_items), oldest-created first (the
// order they were placed in, which is also pickup order — legs are
// created in the same order the cart grouped them in).
tripsRouter.get('/:id', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    const { data: trip, error: tripErr } = await supabase.from('trips')
      .select('*, addresses(label, line1, landmark, recipient_name, recipient_phone, map_address)')
      .eq('id', req.params.id).eq('customer_id', req.user!.id).maybeSingle();
    if (tripErr) throw new AppError(503, 'TRACKING_UNAVAILABLE', 'Tracking is temporarily unavailable. Please retry.');
    if (!trip) throw new AppError(404, 'TRIP_NOT_FOUND', 'Trip not found.');
    // Real RLS (trips_customer_read, 014_trips.sql) already scopes this to
    // the caller's own trip via a user-scoped client; this explicit check
    // is defense in depth for the service-role fetch above, same reasoning
    // orders.ts's own GET /:id already documents.
    if (trip.customer_id !== req.user!.id) throw new AppError(404, 'TRIP_NOT_FOUND', 'Trip not found.');

    const { data: orders, error: ordersErr } = await supabase
      .from('orders')
      .select('*, order_items(*, products(name, image_url, unit)), fulfilment_refund_attempts(amount_paise,status,updated_at), stores(name, avg_prep_minutes)')
      .eq('trip_id', trip.id)
      .order('placed_at', { ascending: true });
    if (ordersErr) throw ordersErr;

    // Same real riders.user_id lookup routes/orders.ts's own GET /:id
    // makes — one rider does the whole trip's multi-stop pickup (this
    // file's own header note), so every leg shares the identical
    // rider_id; fetched once here and attached to every leg rather than
    // once per leg. Only present once a rider is actually assigned
    // (out_for_delivery onward) — same "never a placeholder" rule.
    const ridersById = new Map<string, { name: string; phone: string; deliveries: number }>();
    const riderIds = [...new Set((orders ?? []).map((o) => o.rider_id).filter((id): id is string => !!id))];
    if (riderIds.length > 0) {
      await Promise.all(
        riderIds.map(async (riderId) => {
          const [{ data: riderRow }, { count: deliveries }] = await Promise.all([
            supabase.from('riders').select('name, phone').eq('user_id', riderId).single(),
            supabase.from('orders').select('id', { count: 'exact', head: true }).eq('rider_id', riderId).eq('status', 'delivered'),
          ]);
          if (riderRow) ridersById.set(riderId, { ...riderRow, deliveries: deliveries ?? 0 });
        }),
      );
    }
    const ordersWithRiders = (orders ?? []).map((o) => ({ ...o, order_items: receiptItems(o.order_items), riders: o.rider_id ? (ridersById.get(o.rider_id) ?? null) : null }));

    res.json({ ...fulfilmentBill(withReceiptAddress({ ...trip, fulfilment_refund_attempts: ordersWithRiders.flatMap(order => order.fulfilment_refund_attempts ?? []) })), orders: ordersWithRiders.map(fulfilmentBill), cancellation_refund: await tripRefundSummary(trip.id) });
  } catch (err) {
    next(err);
  }
});

tripsRouter.post('/:id/cancel', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try { res.json(await cancelCustomerTrip(req.params.id as string, req.user!.id, req.body.reason)); } catch (err) { next(err); }
});
