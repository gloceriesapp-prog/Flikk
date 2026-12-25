import { runPaymentReconciliation } from '../payments/ledgerReconciliation.js';
import { enqueueAcceptReminders, enqueueSlotReminders, runMerchantOrderNotifications, runMerchantOrderReceipts } from '../notifications/merchantOrders.js';
import { runStorePayoutPush } from '../notifications/storePayouts.js';
import { syncStoreAvailability } from '../stores/availability.js';
import { runPromotions } from '../promotions/worker.js';
import { cleanupMedia } from '../media/cleanup.js';
import { runPushReceipts } from '../notifications/receipts.js';
import { pruneAuthBudgets } from '../customer-experience/authBudget.js';
import { pruneDeliveryCodes } from '../orders/deliveryCodes.js';
import { runOrderRefunds } from '../payments/orderRefunds.js';
import type { Jobs } from './runner.js';
import { runWeeklyRiderPayoutJob } from '../jobs/weeklyRiderPayouts.js';
import { runReservationExpiry } from '../jobs/expireUnpaidOrders.js';
import { paymentsConfigured } from '../payments/razorpayClient.js';
import { expandDispatchOrRebroadcast } from '../lib/riderDispatch.js';
import { runTripRefunds } from '../payments/tripRefunds.js';
import { runCustomerNotifications } from '../notifications/worker.js';
import { runStoreNoResponse } from '../jobs/storeNoResponse.js';
import { runOrderSla } from '../jobs/orderSla.js';
import { runStuckStateAlerts } from '../jobs/stuckStateAlerts.js';
import { pruneCustomerEvents } from '../routes/customerEvents.js';
import { runCartReminders } from '../jobs/cartReminders.js';
export const jobs: Jobs = {
  paymentReconciliation: runPaymentReconciliation,
  // Store payouts are daily from the store ledger (migration 20261205100000);
  // the weekly store job is retired and its schedule row removed.
  weeklyRiderPayouts: (date, guard) => runWeeklyRiderPayoutJob(date, guard),
  riderDispatch: (_date, guard) => expandDispatchOrRebroadcast(new Date(), guard),
  stuckStateAlerts: (date, guard) => runStuckStateAlerts(date, guard),
  // Untouched carts: push at 24h and 48h (migration 20261207090000).
  cartReminders: (date) => runCartReminders(date),
};

// These are item-claimed queues, not singleton schedules. Worker replicas
// can drain disjoint batches concurrently without a global scheduler lock.
export const queues = {
  storeAvailability: syncStoreAvailability,
  promotions: runPromotions,
  mediaCleanup: cleanupMedia,
  // Provider reconciliation runs first so expiry never releases a paid checkout.
  reservationExpiry: runReservationExpiry,
  // Orders a store never answered within delivery_settings' response window.
  storeNoResponse: (shouldStop) => runStoreNoResponse(shouldStop),
  // Delivery SLA: delay prompts, re-offers, cancels before pickup, overdue
  // alerts (migration 20261213090000; sla_mode alert_only records only).
  orderSla: (shouldStop) => runOrderSla(shouldStop),
  // Refund jobs only exist after a real payment; without keys they would
  // lease and fail every poll, so they wait until Razorpay is configured.
  tripRefunds: async () => { if (paymentsConfigured) await runTripRefunds(); },
  orderRefunds: async () => { if (paymentsConfigured) await runOrderRefunds(); },
  deliveryCodes: pruneDeliveryCodes,
  authBudgets: pruneAuthBudgets,
  customerEvents: pruneCustomerEvents,
  merchantOrderNotifications: runMerchantOrderNotifications,
  merchantOrderReceipts: runMerchantOrderReceipts,
  // "Pack it" alerts for accepted scheduled orders (migration 20261208140000).
  slotReminders: enqueueSlotReminders,
  // "Order still waiting" with 5 minutes left to accept (migration 20261222090000).
  acceptReminders: enqueueAcceptReminders,
  // "Payout sent" to store owners/staff (migration 20261205130000).
  storePayoutPush: runStorePayoutPush,
  customerNotifications: runCustomerNotifications,
  pushReceipts: runPushReceipts,
} satisfies Record<string, (shouldStop: () => boolean) => Promise<unknown>>;

// Pause between empty passes. Every pass is at least one request to Supabase
// (about 1 KB of its monthly egress even when nothing is waiting): polling all
// of these every ~2 seconds made 770,000 requests a day and used up the plan
// (2026-12-22). Quick only where someone is waiting for a phone to ring.
const second = 1000, minute = 60 * second;
export const queueEveryMs: Record<string, number> & Record<keyof typeof queues, number> = {
  merchantOrderNotifications: 5 * second,
  customerNotifications: 10 * second,
  reservationExpiry: 15 * second,
  storeAvailability: 30 * second,
  storeNoResponse: 30 * second,
  // Rules counted in minutes, or bank transfers that take days.
  orderSla: minute,
  acceptReminders: minute,
  slotReminders: minute,
  tripRefunds: minute,
  orderRefunds: minute,
  promotions: minute,
  storePayoutPush: minute,
  merchantOrderReceipts: minute,
  pushReceipts: minute,
  // Deleting rows that expired a day or more ago; files no longer used.
  deliveryCodes: 10 * minute,
  authBudgets: 10 * minute,
  customerEvents: 60 * minute,
  mediaCleanup: 10 * minute,
};
