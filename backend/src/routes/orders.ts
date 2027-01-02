import { hasMeat } from '../lib/meatOrder.js';
import { partnerOrderError } from '../partner/orders.js';
import { resolveStoreAccess } from '../stores/access.js';
import { logger } from '../lib/logger.js';
import { deliveryStores } from '../customer-experience/browse.js';
import { receiptItems, withReceiptAddress } from '../customer-experience/receipt.js';
import { HISTORY_SELECT, PLACED_ORDER_FILTER } from '../history/customerHistory.js';
import { checkoutAttemptIdentity, findCheckoutAttempt, commitCheckoutAttempt } from '../lib/checkoutAttempts.js';
// The highest-risk endpoints in the backend. Source: specs/00-foundation/api-conventions.md
import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';
import { requireActivePartner, requireApproved, requireAuth, requireRole, type AuthedRequest } from '../middleware/auth.js';
import { getStoreCommissions } from '../lib/commission.js';
import { confirmCheckoutQuote } from '../lib/checkoutQuoteService.js';
import { parseTip } from '../lib/checkoutQuote.js';
import { checkoutTransactionError } from '../lib/checkoutItems.js';
import type { CartItem } from '../lib/orderValidation.js';
import { resolveAddressId } from '../lib/resolveAddress.js';
import {
  canRoleTransition,
  isValidTransition,
  timestampColumnFor,
  type OrderStatus,
} from '../lib/orderStateMachine.js';
import { notifyStoresOfNewOrder } from '../payments/newOrderPush.js';
import { completeDelivery, verifyDelivery } from '../orders/deliveryCodes.js';
import { notifyStoresOfDelivery } from '../orders/deliveredPush.js';
import { isRiderCancelReasonCode } from '../lib/cancelReasons.js';
import { isRiderDeliveryFailureReasonCode } from '../lib/deliveryFailureReasons.js';
import { PRODUCT_WITH_VARIANTS_SELECT } from './stores.js';
import { recentOrderProductIds, reorderByRank, reorderWindowStart } from '../lib/buyItAgain.js';
import { notifyRiderOrderPacked, triggerDispatch } from '../lib/riderDispatch.js';
import { notifySlaCancelled, type SlaCancelled } from '../jobs/orderSla.js';
import { assertNewOrderAllowed } from '../payments/availability.js';
import { applyCustomerPrices } from '../lib/customerPrice.js';
import { resolvePreorder } from '../lib/preorders.js';

export const ordersRouter = Router();
// Free-text cancel reasons (customer/partner) are shown to other parties.
export const MAX_CANCEL_REASON_LENGTH = 300;
const tripNotReady = () =>
  new AppError(409, 'TRIP_NOT_READY', 'Another shop in this trip has not packed yet. Pick up once every shop has packed.');

interface CreateOrderBody {
  attempt_id: string;
  quote_token: string;
  store_id: string;
  // Checkout requires an owned, saved address with a valid map pin.
  address_id: string;
  items: CartItem[];
  // Optional cart-level coupon (lib/promos.ts) — re-validated here from
  // scratch even if the client already called POST /promos/validate; the
  // discount actually applied is never trusted from that earlier call.
  promo_code?: string;
  // 'cod' | 'online' — real distinction jobs/expireUnpaidOrders.ts needs
  // to tell a legitimate Cash-on-Delivery order apart from an abandoned
  // online-payment attempt (both look identical via provider_payment_id
  // alone: null either way). Defaults to 'cod' server-side (migration
  // 034's own default) if the client ever omits it.
  payment_method?: 'cod' | 'online';
  // Pre-order carts only: delivery day + slot (lib/preorders.ts).
  preorder?: unknown;
}

// POST /orders — all-or-nothing: validate stock, lock prices, single-store only,
// create order + order_items in one transaction, payment is started separately (POST /payments/create-order).
// See specs/00-foundation/api-conventions.md.
ordersRouter.post('/', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    const body = req.body as CreateOrderBody;
    if (!body.store_id || !body.address_id || !body.items?.length) {
      throw new AppError(400, 'INVALID_ORDER', 'store_id, a saved address_id, and items are required.');
    }

    if (body.payment_method != null && !['cod', 'online'].includes(body.payment_method)) throw new AppError(400, 'INVALID_PAYMENT_METHOD', 'Choose a valid payment method.');
    const tip = parseTip(req.body);
    const identity = checkoutAttemptIdentity(req.body, 'order');
    // Independent reads run together; each step only waits on what it needs.
    // The checkout switch and payment methods (admin flags, env as hard kill). A
    // replayed attempt is answered even if the method has since been closed.
    const methodOpen = Promise.resolve(assertNewOrderAllowed(body.payment_method ?? 'cod'));
    methodOpen.catch(() => {}); // rethrown below unless this is a replay
    const previous = await findCheckoutAttempt(req.user!.id, identity.id, identity.fingerprint);
    if (previous) { res.status(200).json(previous.result); return; }
    await methodOpen;
    // An order booked into a slot may be placed while the shop is closed.
    const scheduled = body.preorder != null;
    const device = req.get?.('X-Welcome-Device') || undefined;
    const quote = await (scheduled
      ? confirmCheckoutQuote(body.items, req.user!.id, body.quote_token, body.promo_code, body.store_id, body.address_id, tip, device, true)
      : confirmCheckoutQuote(body.items, req.user!.id, body.quote_token, body.promo_code, body.store_id, body.address_id, tip, ...(device ? [device] as [string] : [])));
    const pricedItems = quote.items;
    const { itemTotal, deliveryFee, discountAmount, handlingFee, total } = quote.bill;
    const promoCodeId = quote.promoCodeId;
    // Pre-order slot before the address too, so a refused slot writes nothing.
    const preorder = await resolvePreorder(body.preorder, pricedItems);
    // Address after the quote: its legacy inline path writes a new row, and a
    // stale quote must leave nothing behind. Commission is read alongside.
    const [commissions, addressId] = await Promise.all([getStoreCommissions(pricedItems), resolveAddressId(req.user!.id, body)]);
    // Category rates (or the store's own rate), capped per order.
    const commissionAmount = commissions.get(body.store_id) ?? 0;
    // Keep preparation metadata for existing API consumers. Delivery ETA
    // comes from the immutable estimate attached by migration 061, not
    // preparation time. Best-effort, so it overlaps the commit below.
    const storeLookup = Promise.resolve(supabase.from('stores').select('avg_prep_minutes').eq('id', body.store_id).single())
      .then(({ data }) => data, () => null);

    // Supabase JS has no multi-statement transaction API; this is executed as a
    // Postgres function (create_order) to keep order + order_items atomic.
    const { data: attempt, error: rpcErr } = await commitCheckoutAttempt(req.user!.id, identity, 'order', {
      p_customer_id: req.user!.id,
      p_store_id: body.store_id,
      p_address_id: addressId,
      p_item_total: itemTotal,
      p_delivery_fee: deliveryFee,
      p_commission_amount: commissionAmount,
      p_total: total,
      p_items: pricedItems,
      p_promo_code_id: promoCodeId,
      p_discount_amount: discountAmount,
      p_payment_method: body.payment_method ?? 'cod',
      p_handling_fee: handlingFee,
      p_tip_amount: quote.bill.tipAmount,
      ...(quote.welcomeReservation ? { p_welcome: quote.welcomeReservation, p_welcome_device: device } : {}),
      ...(preorder ? { p_deliver_from: preorder.deliver_from, p_deliver_until: preorder.deliver_until } : {}),
    });
    if (rpcErr) throw checkoutTransactionError(rpcErr.code);
    if (!attempt) throw new AppError(503, 'CHECKOUT_UNAVAILABLE', 'Please retry this checkout.');
    const created = attempt.result;
    if (attempt.replayed) { res.status(200).json(created); return; }

    const store = await storeLookup;

    // COD is a real order from this moment, so the store hears now. An online
    // order is announced only once paid (settleCheckoutPayment) — never twice,
    // and never for a checkout the customer abandons.
    if ((body.payment_method ?? 'cod') === 'cod') void notifyStoresOfNewOrder({ orderId: created.id });

    // Razorpay payment initiated by the caller once the order id is known —
    // kept out of this handler to avoid a second external-service failure mode
    // inside the same transaction boundary. See specs/05-platform/payments.md.
    res.status(201).json({ ...created, avg_prep_minutes: store?.avg_prep_minutes ?? null });
  } catch (err) {
    next(err);
  }
});

// GET /orders — the caller's own order history (Purchase screen's Live
// Order / Past Orders split, apps/customer). Store-owner/rider have their
// own already-scoped equivalents (GET /partner/orders, GET /rider/
// assignments) — this one is customer-only on purpose, not a shared "list
// orders" endpoint, since what "mine" means differs per role.
ordersRouter.get('/', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    const { data, error } = await supabase
      .from('orders')
      // trips(total, delivery_fee) — only non-null for a leg of a real
      // multi-store trip (orders.trip_id FK); PurchaseScreen groups these
      // by trip_id into one combined card and needs the trip's own real
      // combined total, not a sum of each leg's own total (which is
      // deliberately just item_total with delivery_fee=0 per leg —
      // migrations/015_create_trip_orders_fn.sql's own note — the real
      // combined charge lives only on trips.total).
      .select(HISTORY_SELECT)
      .eq('customer_id', req.user!.id).or(PLACED_ORDER_FILTER)
      .order('placed_at', { ascending: false }).order('id', { ascending: false }).limit(20);
    if (error) throw error;
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// GET /orders/buy-it-again — Home's "Buy It Again" row (apps/customer's
// screens/home/buy-it-again/). Real repeat-purchase signal, not a
// recommendation: every product this customer has actually had delivered
// before, ranked by how many separate delivered orders included it (most
// repeat-bought first), ties broken by most recently ordered. Registered
// BEFORE GET /:id below — Express matches routes in declaration order, and
// :id would otherwise swallow this literal path as if "buy-it-again" were
// an order id.
//
// Renders an empty array for a brand-new customer with no delivered order
// yet — apps/customer's own useBuyItAgain hook treats that as "don't show
// this section" (same "no real data = section off" convention every other
// Home row already follows), never a placeholder product.
const BUY_IT_AGAIN_LIMIT = 10;

ordersRouter.get('/buy-it-again', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    const storeIds = await deliveryStores(req.query);
    if (!storeIds.length) return res.json([]);
    const { data: candidates, error: candidateError } = await supabase.rpc('repeat_purchase_candidates', {
      p_customer: req.user!.id, p_stores: storeIds, p_limit: BUY_IT_AGAIN_LIMIT,
    });
    if (candidateError) throw candidateError;
    const rankedProductIds = ((candidates ?? []) as { product_id: string }[]).map(row => row.product_id);
    if (rankedProductIds.length === 0) return res.json([]);

    // Same real-catalog gates every other product feed applies (routes/
    // stores.ts's own note) — a product this customer bought before but
    // that's since gone out of stock, been unapproved, or had its store
    // deactivated has no business showing up as reorderable right now.
    const { data: products, error: productsErr } = await supabase
      .from('products')
      .select(PRODUCT_WITH_VARIANTS_SELECT)
      .in('id', rankedProductIds)
      .is('quick_tab_key', null)
      .in('store_id', storeIds)
      .eq('is_in_stock', true)
      .eq('approval_status', 'approved').eq('customer_visible', true).eq('preorder_enabled', false)
      .eq('stores.is_active', true)
      .neq('stock_status', 'out_of_stock');
    if (productsErr) throw productsErr;

    res.json(applyCustomerPrices(reorderByRank(rankedProductIds, products ?? [])));
  } catch (err) {
    next(err);
  }
});

// GET /orders/reorder-items — the Re-order tab (apps/customer's
// screens/reorder/): live products from this customer's most recent placed
// orders (delivered, on the way and scheduled; not cancelled or failed),
// newest first, from shops that deliver to the pin. Pre-order products stay
// in (the app books their slot as usual). Out-of-stock products stay too, so
// the customer sees why they can't re-order. ?days=N keeps only orders placed
// in the last N days (Buy again tab: 2). Before GET /:id, same reason as
// buy-it-again.
const REORDER_ORDER_LIMIT = 40;
const REORDER_ITEM_LIMIT = 40;

ordersRouter.get('/reorder-items', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    res.set('Cache-Control', 'private, no-store');
    const storeIds = await deliveryStores(req.query);
    if (!storeIds.length) return res.json([]);
    const since = reorderWindowStart(req.query.days);
    let ordersQuery = supabase.from('orders').select('placed_at, order_items(product_id)')
      .eq('customer_id', req.user!.id).not('status', 'in', '(cancelled,failed)').or(PLACED_ORDER_FILTER);
    if (since) ordersQuery = ordersQuery.gte('placed_at', since);
    const { data: orders, error: ordersError } = await ordersQuery.order('placed_at', { ascending: false }).limit(REORDER_ORDER_LIMIT);
    if (ordersError) throw ordersError;
    const productIds = recentOrderProductIds(orders ?? [], REORDER_ITEM_LIMIT);
    if (productIds.length === 0) return res.json([]);
    const { data: products, error: productsError } = await supabase.from('products').select(PRODUCT_WITH_VARIANTS_SELECT)
      .in('id', productIds).in('store_id', storeIds).is('quick_tab_key', null)
      .eq('approval_status', 'approved').eq('customer_visible', true).eq('stores.is_active', true);
    if (productsError) throw productsError;
    res.json(applyCustomerPrices(reorderByRank(productIds, products ?? [])));
  } catch (err) {
    next(err);
  }
});

// "Cancel & refund" after the delay prompt (migration 20261213090000): the
// SLA's guarded cancel, own order only, only before pickup.
ordersRouter.post('/:id/cancel-delayed', requireAuth, requireRole('customer'), async (req: AuthedRequest, res, next) => {
  try {
    const { data, error } = await supabase.rpc('customer_cancel_delayed_order', { p_order: req.params.id, p_customer: req.user!.id });
    if (error?.code === 'P0404') throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    if (error?.code === 'P0409') throw new AppError(409, 'ORDER_NOT_CANCELLABLE', error.message);
    if (error) throw error;
    const cancelled = (data?.cancelled ?? []) as SlaCancelled[];
    if (!cancelled.length) throw new AppError(409, 'ORDER_NOT_CANCELLABLE', 'Your order is already on its way');
    void notifySlaCancelled(cancelled);
    res.json({ cancelled: cancelled.map(c => c.order_id) });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/:id', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    // RLS (via a user-scoped client) is the real enforcement; service-role fetch
    // here is filtered defensively so a route bug can't leak cross-role data.
    const { data, error } = await supabase
      .from('orders')
      .select('*, order_items(*, products(name, image_url, unit, category)), stores(name, avg_prep_minutes), addresses(label, line1, landmark, recipient_name, recipient_phone, map_address)')
      .eq('id', req.params.id)
      .maybeSingle();
    if (error) throw new AppError(503, 'TRACKING_UNAVAILABLE', 'Tracking is temporarily unavailable. Please retry.');
    if (!data) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');

    const u = req.user!;
    const visible =
      u.role === 'admin' ||
      (u.role === 'customer' && data.customer_id === u.id) ||
      (u.role === 'rider' && data.rider_id === u.id) ||
      u.role === 'store_owner'; // further narrowed by store ownership check below
    if (!visible) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');

    if (u.role === 'store_owner') {
      const store = await resolveStoreAccess(u.id, data.store_id);
      if (!store) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    }

    // riders.user_id -> users.id, same FK orders.rider_id points at — no
    // direct orders->riders FK for PostgREST to auto-embed, so this is a
    // second real lookup, not a fabricated join. Only present once a rider
    // is actually assigned (out_for_delivery onward); TrackOrderScreen's
    // own rider card renders nothing without it, never a placeholder.
    // deliveries is a real count (every order this rider has ever actually
    // delivered, across every store/trip — riders has no such column of
    // its own) — DeliveryRiderCard.tsx used to show a hardcoded fabricated
    // number here regardless of which real rider was assigned; this is
    // what replaces it with the truth.
    let rider: { name: string; phone: string; deliveries: number } | null = null;
    if (data.rider_id) {
      const [{ data: riderRow }, { count: deliveries }] = await Promise.all([
        supabase.from('riders').select('name, phone').eq('user_id', data.rider_id).single(),
        supabase.from('orders').select('id', { count: 'exact', head: true }).eq('rider_id', data.rider_id).eq('status', 'delivered'),
      ]);
      rider = riderRow ? { ...riderRow, deliveries: deliveries ?? 0 } : null;
    }

    res.set('Cache-Control','private, no-store');
    res.json({ ...withReceiptAddress(data), has_meat: hasMeat(data.order_items), order_items: receiptItems(data.order_items), riders: rider });
  } catch (err) {
    next(err);
  }
});

interface StatusBody {
  status: OrderStatus;
  // Only meaningful (and only ever stored) alongside status: 'cancelled' —
  // apps/rider's CancelOrderModal and apps/partner's reject flow both
  // already collect a real reason from the person cancelling; this is
  // where it lands instead of being silently discarded.
  reason?: string;
}

// PATCH /orders/:id/status — state machine + role-ownership enforced here, not client-side.
// 'customer' added alongside the other three roles specifically for the
// cancelled transition — orderStateMachine.ts's own canRoleTransition
// still only allows a customer to reach 'cancelled', never any other
// status, so this doesn't open packed/out_for_delivery/delivered to them.
ordersRouter.patch(
  '/:id/status',
  requireAuth,
  requireRole('customer', 'store_owner', 'rider', 'admin'),
  requireApproved,
  requireActivePartner,
  async (req: AuthedRequest, res, next) => {
    try {
      const { status: to, reason } = (req.body ?? {}) as StatusBody;
      if (reason !== undefined && reason !== null && (typeof reason !== 'string' || reason.length > MAX_CANCEL_REASON_LENGTH)) {
        throw new AppError(400, 'INVALID_CANCEL_REASON', `Keep the reason under ${MAX_CANCEL_REASON_LENGTH} characters.`);
      }
      const { data: order, error } = await supabase
        .from('orders')
        .select('id, status, store_id, rider_id, customer_id, trip_id, total, provider_payment_id, payment_method')
        .eq('id', req.params.id)
        .single();
      // A database fault must not read as "not found": the rider app drops a
      // queued step on a 4xx and keeps it on a 5xx.
      if (error && error.code !== 'PGRST116' && error.code !== '22P02') throw error;
      if (!order) throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');

      if (to === 'packed' && order.payment_method === 'online' && !order.provider_payment_id) {
        throw new AppError(409, 'PAYMENT_PENDING', 'Wait for payment before packing this order.');
      }
      const from = order.status as OrderStatus;
      if (to === 'delivered' && from === 'delivered' && req.user!.role === 'rider' && order.rider_id === req.user!.id) {
        res.json(await completeDelivery(order.id, req.user!.id));
        return;
      }
      // A rider's app resends "Picked up" and "Can't deliver" when the reply is
      // lost on a weak network. If that rider's order is already there, answer
      // with it: no write, no money, no pushes. "Delivered" replays above.
      const repeatable = req.user!.role === 'rider' && (to === 'out_for_delivery' || to === 'failed');
      const currentIfRepeated = async (): Promise<Record<string, unknown> | null> => {
        if (!repeatable) return null;
        const { data: current, error: readError } = await supabase.from('orders').select().eq('id', order.id).single();
        if (readError) throw readError;
        return current.rider_id === req.user!.id && current.status === to ? current : null;
      };
      if (repeatable && from === to && order.rider_id === req.user!.id) {
        const current = await currentIfRepeated();
        if (current) {
          res.json(current);
          return;
        }
      }
      if (!isValidTransition(from, to)) {
        throw new AppError(409, 'INVALID_TRANSITION', `Cannot move order from ${from} to ${to}.`);
      }
      if (!canRoleTransition(req.user!.role, to)) {
        throw new AppError(403, 'FORBIDDEN', `Role ${req.user!.role} cannot set status ${to}.`);
      }
      if (req.user!.role === 'store_owner') {
        const store = await resolveStoreAccess(req.user!.id, order.store_id);
        if (!store) throw new AppError(403, 'FORBIDDEN', 'Not your store.');
      }
      if (req.user!.role === 'rider' && order.rider_id !== req.user!.id) {
        throw new AppError(403, 'FORBIDDEN', 'Not your assignment.');
      }
      if (req.user!.role === 'customer' && order.customer_id !== req.user!.id) {
        throw new AppError(403, 'FORBIDDEN', 'Not your order.');
      }

      if (req.user!.role === 'customer' && order.trip_id && to === 'cancelled') {
        throw new AppError(409, 'TRIP_CANCELLATION_REQUIRED', 'Cancel this multi-shop order through its trip.');
      }
      if (to === 'out_for_delivery' && order.trip_id) {
        // Once any leg is picked up the trip can no longer be cancelled, so a
        // shop that never packs would strand the whole trip. Pick up only
        // after every shop in the trip has packed.
        const { data: unpacked, error: siblingErr } = await supabase.from('orders').select('id')
          .eq('trip_id', order.trip_id).eq('status', 'placed').neq('id', order.id).limit(1);
        if (siblingErr) throw siblingErr;
        if (unpacked?.length) throw tripNotReady();
      }
      const tsCol = timestampColumnFor(to);
      const update: Record<string, unknown> = { status: to };
      if (tsCol) update[tsCol] = new Date().toISOString();
      if (to === 'cancelled' && reason) {
        // A rider cancels only pre-pickup and only from CancelOrderModal's
        // fixed reason list, so their reason must be one of the known codes
        // (lib/cancelReasons.ts — mirror of @gloceries/shared). Scoped to riders
        // deliberately: partner-reject and customer-cancel reasons on this
        // same endpoint stay free text, so this check must not touch them.
        if (req.user!.role === 'rider' && !isRiderCancelReasonCode(reason)) {
          throw new AppError(400, 'INVALID_CANCEL_REASON', 'Unknown cancellation reason.');
        }
        update.cancel_reason = reason;
      }
      // Who cancelled (migration 109), shown to admin next to the reason.
      if (to === 'cancelled') update.cancelled_by = req.user!.role;

      if (order.trip_id && to === 'cancelled') {
        // A shared payment must never be refunded as a gross individual leg.
        // Authorized merchants/riders/admin cancel the whole pre-pickup trip.
        // cancel_trip_from_leg (migration 109) wraps cancel_customer_trip and
        // records which leg/store (and role) caused the trip cancellation.
        // A shop that cannot take the meat or fish part is removed alone while
        // another shop is live; only its items are refunded (or not collected).
        if (req.user!.role === 'store_owner') {
          const { data: declined, error: declineError } = await supabase.rpc('decline_meat_trip_leg', {
            p_order: order.id, p_reason: reason ?? 'Order cancelled', p_actor_role: req.user!.role,
          });
          if (declineError) throw declineError;
          if ((declined as { outcome: string }).outcome === 'declined') {
            const { data: removed, error: readError } = await supabase.from('orders').select().eq('id', order.id).single();
            if (readError) throw readError;
            res.json(removed);
            return;
          }
        }
        const { data: outcome, error: cancelError } = await supabase.rpc('cancel_trip_from_leg', {
          p_order: order.id, p_reason: reason ?? 'Order cancelled', p_actor_role: req.user!.role,
        });
        if (cancelError) throw cancelError;
        if ((outcome as { outcome: string }).outcome !== 'cancelled') {
          throw new AppError(409, 'TRIP_CANCELLATION_BLOCKED', 'This trip can no longer be cancelled after pickup.');
        }
        const { data: cancelled, error: readError } = await supabase.from('orders').select().eq('id', order.id).single();
        if (readError) throw readError;
        res.json(cancelled);
        return;
      }

      if (to === 'failed') {
        // Post-pickup counterpart to cancel: a rider who's collected the
        // parcel but can't complete the drop (customer unreachable, wrong
        // address) marks the order failed. Reason is required and must be a
        // known code — same rider-scoped validation the cancel block above
        // applies, just against the drop-phase reason set. (Only a rider can
        // reach 'failed' at all — orderStateMachine's TRANSITION_OWNER — so the
        // role guard here is belt-and-suspenders, mirroring cancel for
        // consistency.)
        if (req.user!.role === 'rider' && !isRiderDeliveryFailureReasonCode(reason)) {
          throw new AppError(400, 'INVALID_FAILURE_REASON', 'Unknown delivery-failure reason.');
        }
        if (order.trip_id) {
          const { error: tripError } = await supabase.rpc('fail_assigned_trip', {
            p_trip: order.trip_id, p_rider: req.user!.id, p_reason: reason,
          });
          if (tripError) {
            // Two copies of the same report can arrive together.
            const current = await currentIfRepeated();
            if (current) {
              res.json(current);
              return;
            }
            // P0001 is the function's own refusal; anything else can be retried.
            if (tripError.code !== 'P0001') throw tripError;
            throw new AppError(409, 'TRIP_CHANGED', 'Refresh this trip before retrying.');
          }
          const { data: failed, error: readError } = await supabase.from('orders').select().eq('id', order.id).single();
          if (readError) throw readError;
          res.json(failed);
          return;
        }
        // REUSE orders.cancel_reason — status ('failed' vs 'cancelled')
        // disambiguates which flow stored it, so no new column/migration is
        // needed for the reason itself (the status enum widening is migration
        // 052; that constraint change was unavoidable).
        update.cancel_reason = reason;
      }

      // Delivery completion (whole order or trip) and its earning commit in one database
      // transaction. Other status writes have atomic financial DB triggers.
      let updated: Record<string, unknown>;
      let deliveryReplayed = false;
      if (to === 'delivered') {
        const delivery = await verifyDelivery(order.id, req.user!.id);
        updated = delivery.order;
        deliveryReplayed = delivery.replayed;
      } else {
        const { data: result, error: updateErr } = await supabase.from('orders').update(update)
          .eq('id', order.id).eq('status', from).select().maybeSingle();
        // guard_checkout_order (migration 107) refuses a pickup while a
        // sibling trip leg is unpacked; same outcome as the pre-check above.
        if (updateErr?.code === 'P0409' && to === 'out_for_delivery') throw tripNotReady();
        if (updateErr) throw to === 'packed' ? partnerOrderError(updateErr) : updateErr;
        if (!result) {
          // Same repeat, arriving while the first one was being written.
          const current = await currentIfRepeated();
          if (current) {
            res.json(current);
            return;
          }
          throw new AppError(409, 'ORDER_CHANGED', 'The order changed. Refresh before retrying.');
        }
        updated = result;
      }

      // The rider search normally started when the store accepted (worker,
      // lib/riderDispatch.ts). On packed: start it now if it hasn't started
      // yet, or tell the rider who already took the order that it's ready.
      // Fire-and-forget, never blocks this response.
      if (to === 'packed') {
        const packed = { id: String(updated.id), store_id: String(updated.store_id), rider_id: updated.rider_id as string | null, trip_id: updated.trip_id as string | null };
        void (packed.rider_id ? notifyRiderOrderPacked(packed) : triggerDispatch(packed)).catch((err) =>
          logger.error({ err, orderId: updated.id }, 'Rider dispatch failed'),
        );
      }

      if (to === 'delivered' && !deliveryReplayed) {
        // Every store whose leg this call delivered gets its own earned push
        // (orders/deliveredPush.ts) — a trip delivers all legs at once.
        void notifyStoresOfDelivery(order, updated);
      }

      // Realtime propagation is automatic via Supabase's replication on this
      // table update. Push is best-effort and never blocks the response —
      // a customer who didn't get notified still sees the new status next
      // time TrackOrderScreen polls.
      // The database trigger records an inbox entry and durable push job atomically.

      res.json(updated);
    } catch (err) {
      next(err);
    }
  },
);
