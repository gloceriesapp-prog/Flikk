// Rider's own order queue — online/offline status, nearby dispatch offers
// (shown by the order alert sheet, features/order-alert), active
// assignments, and the full delivered-order history (persisted across
// restarts — EarningsScreen derives its Today/Week/All-time views from
// this one array by filtering on deliveredAt, rather than keeping
// separate "today" vs "history" state to drift out of sync).
//
// Backed by real data: api/orders.ts's fetchAssignments polls
// backend/src/routes/rider.ts's GET /assignments (real orders, real RLS,
// real rider_id = this account). There is no on-device sample data.
//
// Real backend limitation this still works around rather than pretends
// doesn't exist:
// - No accept/reject concept for an ADMIN-assigned order specifically —
//   admin's own PATCH /admin/orders/:id/assign-rider commits that
//   assignment before this app ever sees it (a manual override path that
//   coexists with automated dispatch below, same atomic
//   `rider_id is null` guard either way). So a brand-new assignment goes
//   straight into activeOrders, with an OS notification while online
//   (notifyNewAssignment) — there is nothing to accept or decline.
//
// Presence/location IS real now (automated rider dispatch, explicit
// CLAUDE.md scope override — see that file's own Scope discipline
// section): goOnline/goOffline call PATCH /rider/status
// (backend/src/routes/rider.ts), and while online a periodic ping
// (LOCATION_PING_INTERVAL_MS) reports the rider's live position, which is
// what lib/riderDispatch.ts's own nearby_online_riders RPC actually reads
// when a store packs an order. `nearbyOffers`/startOffersPoll below are
// the rider's own "available pickups near me" list backed by GET
// /rider/dispatch-offers, separate from activeOrders — an offer only
// becomes a real assignment (and shows up via the existing GET
// /assignments poll) once acceptOffer wins the atomic accept race.
//
// Status step order mirrors backend/src/lib/orderStateMachine.ts's own
// stages (placed -> packed -> out_for_delivery -> delivered) but split
// finer for what a rider specifically does: 'assigned' (backend's
// 'packed') -> 'picked_up' (backend's 'out_for_delivery'; the real PATCH
// fires on this transition) -> 'arrived_at_customer' (confirmed by the rider
// and stored for the customer) -> 'delivered' (another real PATCH,
// which is also what makes backend/src/routes/orders.ts write the real
// rider_earnings row).

import * as SecureStore from 'expo-secure-store';
import * as Haptics from 'expo-haptics';
import { Alert, AppState, Vibration } from 'react-native';
import { create } from 'zustand';
import { acceptDispatchOffer, fetchDispatchOffers, updateRiderStatus, type AcceptDispatchOfferResult, type DispatchOffer } from '../api/dispatch';
import { fetchAssignmentHistory, fetchAssignments, markOrderArrived, toRiderOrder, updateOrderStatus } from '../api/orders';
import { mergeHistory } from './orderHistory';
import { createOutbox, type PendingAction, type PendingKind } from '../features/pending/outbox';
import { onlineStore } from '../network/online';
import type { RiderOrder } from '../data/mockOrders';
import { getCurrentCoordinates, hasLocationPermission, requestLocationPermission } from '../location/riderLocation';
import { startBackgroundLocation, stopBackgroundLocation } from '../location/backgroundLocation';
import { ApiError } from '../api/client';
import { useAuthStore } from './useAuthStore';
import { todayKey } from '../utils/date';
import { carryOverActiveMs } from '../utils/activeTime';
import { loopPlan, normalizeAppState } from './presenceLoops';
import { newOfferIds } from '../features/push-notifications/offerPush';
import { track } from '../analytics/track';
import { notifyNewAssignment } from '../features/order-alert/notifyNewAssignment';

export const STATUS_STEPS: RiderOrder['status'][] = ['assigned', 'picked_up', 'arrived_at_customer', 'delivered'];

// Local-only orders with no backend row: the dev-only order-alert demo
// ('demo-…', features/order-alert/previewOffer.ts) plus any 'mock-…'/
// 'sample-…' rows older dev builds saved. They never reach the API (status
// writes move them locally), survive the assignments poll while in hand,
// are never persisted, and hydrate drops any already saved on a phone.
export const isLocalOrder = (id: string) => /^(mock|demo|sample)[-]/.test(id);

// Render invariant: any RiderOrder array put into state must be unique by id
// (two rows with one id crash the list renderers with duplicate React keys).
// Write paths already dedupe, but persisted blobs can predate that guard — a
// HISTORY_KEY written with 'demo-1' twice by an older build survives on disk
// and no write-path guard ever cleans it. Dedupe on the way IN (hydrate), so
// old bad data heals regardless of which writer/version produced it. First
// occurrence wins (persisted order is newest-first). ponytail: one guard at
// the read choke point beats trusting every historical writer.
const dedupById = (orders: RiderOrder[]): RiderOrder[] => {
  const seen = new Set<string>();
  return orders.filter((o) => {
    if (seen.has(o.id) || isLocalOrder(o.id)) return false;
    seen.add(o.id);
    return true;
  });
};

// #22: true when two arrays have identical content (same length, same per-item
// JSON by position). The 12s assignment poll and 20s dispatch-offer refresh
// rebuild fresh arrays every tick even when nothing actually changed; callers
// use this to keep the PREVIOUS array reference on an unchanged poll, so Home's
// store subscribers (and the memoized cards) don't re-render every tick.
// Positional on purpose — a reorder is a real change. JSON per item compares
// id+status+every field at once; both lists are small (a handful of active
// orders / nearby offers), so the cost is negligible.
function sameList<T>(prev: readonly T[], next: readonly T[]): boolean {
  if (prev === next) return true;
  if (prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i++) {
    if (JSON.stringify(prev[i]) !== JSON.stringify(next[i])) return false;
  }
  return true;
}

// How often to re-fetch real assignments. Backend has no realtime push for
// this yet (Supabase Realtime is available but not subscribed to here) —
// polling is the simpler thing that's actually buildable client-side right
// now, same tradeoff apps/partner's WaitingApprovalScreen makes.
const POLL_INTERVAL_MS = 12_000;

const HISTORY_KEY = 'gloceries_rider_order_history';
const MAX_HISTORY = 200;

// Everything below persists to SecureStore so a cold launch restores the
// rider's real state before the first server poll returns (12s away) —
// online/offline, the order in hand, and the cancelled list, alongside the
// delivered history that was already persisted.
const ONLINE_KEY = 'gloceries_rider_is_online';
const CANCELLED_KEY = 'gloceries_rider_cancelled';
const ACTIVE_ORDERS_KEY = 'gloceries_rider_active_orders';

// Active-time-today accumulator (frozen ms + the UTC day it belongs to).
// Persisted so a restart mid-day keeps today's total; a stored date that
// isn't todayKey() is yesterday's total and gets dropped on load (the
// midnight refresh). Live current session is added on top at read time
// (useActiveMsToday), so this only holds *completed* session time.
const ACTIVE_MS_KEY = 'gloceries_rider_active_ms_today';
// SecureStore keys allow only letters, digits, '.', '-' and '_'.
const pendingKey = (owner: string) => `gloceries_rider_pending_step_${owner.replace(/\D/g, '')}`;

// How often, while online, to report a fresh position + refresh the
// nearby-offers list. One precise read per tick (getCurrentCoordinates), not
// continuous high-accuracy tracking — this only needs to be fresh enough
// for a 3-8km dispatch radius, not turn-by-turn precision. 20s: offers are
// first-come, so a rider who only hears about one 45s late usually loses it;
// pushes trigger an immediate refresh on top of this (refreshOffers).
const LOCATION_PING_INTERVAL_MS = 20_000;
const DELIVERY_PING_INTERVAL_MS = 5_000;
const DELIVERY_OFFERS_INTERVAL_MS = 10_000;
// Allow for timer drift when checking whether a ping is due.
const PING_TICK_SLACK_MS = 1_000;

// Played in-app when an offer the rider hasn't seen appears while the app is
// open. The OS push (channel 'offers') covers the app-closed case.
const NEW_OFFER_VIBRATION = [0, 400, 200, 400];

// Finished orders are stored without the customer's number: the rider no
// longer needs it, and the server withholds it for them too.
const withoutPhone = (order: RiderOrder): RiderOrder => (order.customerPhone ? { ...order, customerPhone: '' } : order);

const realOnly = (orders: RiderOrder[]) => orders.filter((o) => !isLocalOrder(o.id));

async function persistHistory(orders: RiderOrder[]): Promise<void> {
  await SecureStore.setItemAsync(HISTORY_KEY, JSON.stringify(realOnly(orders).slice(0, MAX_HISTORY).map(withoutPhone)));
}

async function persistCancelled(orders: RiderOrder[]): Promise<void> {
  await SecureStore.setItemAsync(CANCELLED_KEY, JSON.stringify(realOnly(orders).slice(0, MAX_HISTORY).map(withoutPhone)));
}

async function persistActive(orders: RiderOrder[]): Promise<void> {
  // Only real assignments survive a restart. Demo/sample orders have no
  // backend row, so they'd flash on launch then vanish on the first poll
  // (the reconcile rebuilds activeOrders from server rows) — don't store them.
  await SecureStore.setItemAsync(ACTIVE_ORDERS_KEY, JSON.stringify(realOnly(orders).slice(0, MAX_HISTORY)));
}

interface RiderOrdersState {
  isOnline: boolean;
  onlineSince: number | null;
  // Time spent online earlier today that's already been "banked" (each
  // goOffline adds that session's ms here). The live current session is
  // NOT in here — read the running total via useActiveMsToday. Resets to 0
  // at midnight (see activeMsDate).
  activeMsToday: number;
  activeMsDate: string; // UTC day (todayKey()) activeMsToday belongs to
  activeOrders: RiderOrder[];
  completedOrders: RiderOrder[];
  cancelledOrders: RiderOrder[];
  isHistoryHydrated: boolean;
  // True only between hydrate and the auth-gated resume in RootNavigator:
  // the rider was online when the app last closed, so once we know there's a
  // usable authed rider we call goOnline() to restart the presence loops.
  // Cleared by goOnline (and consumed once) so it never re-fires.
  resumeOnline: boolean;
  // Real, currently-open dispatch offers within range of wherever
  // goOnline's own location loop last reported — see this file's own
  // header note. Cleared the moment the rider goes offline.
  nearbyOffers: DispatchOffer[];
  // The offer shown in the order alert sheet (features/order-alert) — the
  // newest one that arrived while the app was open, or one the rider tapped
  // in Home's list. null when none or the rider closed it.
  popupOfferId: string | null;
  openOfferPopup: (orderId: string) => void;
  closeOfferPopup: () => void;
  acceptOffer: (orderId: string) => Promise<AcceptDispatchOfferResult>;
  hydrateHistory: () => Promise<void>;
  startSync: () => void;
  stopSync: () => void;
  syncNow: () => void;
  refreshOffers: () => Promise<void>;
  // Reconciles the foreground loops (12s assignment poll, 20s presence ping)
  // and the background-location writer to the app's foreground phase + shift
  // state — see presenceLoops.ts for the pure rule. Driven by the single
  // AppState listener in useAutoOnline; `next` is the raw AppStateStatus.
  syncLoopsToAppState: (next: string) => void;
  goOnline: () => Promise<boolean>;
  goOffline: () => void;
  resetForSignOut: () => Promise<void>;
  // The slid step the server has not confirmed yet; null when none.
  pending: PendingAction | null;
  discardPending: () => void;
  advanceOrderStatus: (orderId: string) => Promise<void>;
  cancelOrder: (orderId: string, reason: string) => Promise<void>;
  // Post-pickup delivery failure — the terminal counterpart to cancelOrder
  // (which is pre-pickup only). Backend pays the rider the full fee and moves
  // the order to 'failed'; locally it just leaves the active list (the rider
  // has no failed-orders surface, and the server drops 'failed' from the
  // assignments feed — api/orders.ts's toLocalStatus).
  failOrder: (orderId: string, reason: string) => Promise<void>;
  // Demo/preview aid only — seeds one order into each of active/completed/
  // cancelled so every list layout on Home/Orders/Earnings can be seen
  // without waiting on a real assignment. Not a real data source; gated
  // behind __DEV__ at the call site (HomeScreen.tsx), never shown to a
  // real rider in a production build.
}

// True (and flips useAuthStore to the suspended state) when the backend
// refused presence because an admin suspended this rider.
function handleSuspended(err: unknown): boolean {
  if (!(err instanceof ApiError) || err.code !== 'RIDER_SUSPENDED') return false;
  useAuthStore.getState().setSuspended(err.message || null);
  return true;
}

let pollTimer: ReturnType<typeof setInterval> | null = null;
let locationPingTimer: ReturnType<typeof setInterval> | null = null;
let historyPulled = false;
let lastPingAt = 0;

function stopLocationPing() {
  if (locationPingTimer) {
    clearInterval(locationPingTimer);
    locationPingTimer = null;
  }
}


export const useRiderOrdersStore = create<RiderOrdersState>((set, get) => {
  // Foreground presence ping — hoisted out of goOnline so the AppState resume
  // (syncLoopsToAppState) can restart it on returning to the foreground. One
  // real ping-and-refresh loop covers both jobs: report this rider's current
  // position (what nearby_online_riders reads) and pull a fresh nearbyOffers
  // list from it (what nearby_dispatch_offers reads) — no reason to sample GPS
  // twice for two purposes that both need the exact same fix.
  // Single flight keeps slow GPS or network calls from overlapping.
  let pingInFlight: Promise<void> | null = null;
  let offersRequested = false;
  let lastOffersAt = 0;
  const isOnDelivery = () => get().activeOrders.some(order =>
    order.status === 'picked_up' || order.status === 'arrived_at_customer',
  );

  function pingAndRefresh(forceOffers = true): Promise<void> {
    offersRequested ||= forceOffers;
    pingInFlight ??= runPing().finally(() => {
      pingInFlight = null;
    });
    return pingInFlight;
  }

  async function runPing() {
    lastPingAt = Date.now();
    const coords = await getCurrentCoordinates().catch(() => null);
    if (!coords) return; // permission denied / no fix yet — try again next tick
    const suspendedNow = await updateRiderStatus({ status: 'online', lat: coords.latitude, lng: coords.longitude }).then(
      () => false,
      (err: unknown) => handleSuspended(err),
    );
    if (suspendedNow) {
      get().goOffline();
      return;
    }
    const offersInterval = isOnDelivery() ? DELIVERY_OFFERS_INTERVAL_MS : LOCATION_PING_INTERVAL_MS;
    if (!offersRequested && Date.now() - lastOffersAt < offersInterval - PING_TICK_SLACK_MS) return;
    offersRequested = false;
    lastOffersAt = Date.now();
    const offers = await fetchDispatchOffers(coords.latitude, coords.longitude).catch(() => null);
    // #22: keep the previous nearbyOffers ref when the refreshed list is
    // identical, so Home's "Pickups near you" subscribers don't re-render on a
    // 20s tick that changed nothing.
    if (!offers) return;
    const fresh = newOfferIds(get().nearbyOffers, offers);
    set((s) => ({
      nearbyOffers: sameList(s.nearbyOffers, offers) ? s.nearbyOffers : offers,
      // Pop the newest arrival full screen; drop a popup whose offer is gone
      // (taken by another rider or expired).
      popupOfferId: fresh.length && AppState.currentState === 'active' ? fresh[fresh.length - 1]!
        : s.popupOfferId && offers.some((o) => o.orderId === s.popupOfferId) ? s.popupOfferId : null,
    }));
    if (fresh.length && AppState.currentState === 'active') {
      Vibration.vibrate(NEW_OFFER_VIBRATION);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }

  // One assignments refresh (GET /rider/assignments → active /
  // history). Run by the 12s poll and on demand when a push lands (syncNow).
  let arrivalVersion = 0;

  async function syncAssignments() {
    const versionAtStart = arrivalVersion;
    let rows;
    try {
      rows = await fetchAssignments();
    } catch {
      // Network blip / not-yet-approved-as-a-rider — just skip this
      // cycle, the next poll tries again. Nothing useful to surface to
      // a rider for one missed background refresh.
      return;
    }

    // Ignore a response that began before the arrival write completed.
    if (versionAtStart !== arrivalVersion) return;
    const state = get();
    const mapped = rows.map(toRiderOrder).filter((o): o is RiderOrder => o !== null);

    const knownIds = new Set([
      ...state.activeOrders.map((o) => o.id),
      ...state.completedOrders.map((o) => o.id),
      ...state.cancelledOrders.map((o) => o.id),
    ]);

    // The server never returns local demo orders — keep the ones in hand.
    const nextActive: RiderOrder[] = state.activeOrders.filter((o) => isLocalOrder(o.id));
    const newlyDelivered: RiderOrder[] = [];
    const newlyCancelled: RiderOrder[] = [];
    const newlyAssigned: RiderOrder[] = [];

    for (const order of mapped) {
      if (order.status === 'delivered') {
        if (!state.completedOrders.some((o) => o.id === order.id)) newlyDelivered.push(order);
        continue;
      }
      if (order.status === 'cancelled') {
        if (!state.cancelledOrders.some((o) => o.id === order.id)) newlyCancelled.push(order);
        continue;
      }

      if (!knownIds.has(order.id) && order.status === 'assigned') newlyAssigned.push(order);
      nextActive.push(order);
    }

    set({
      activeOrders: sameList(state.activeOrders, nextActive) ? state.activeOrders : nextActive,
      completedOrders: newlyDelivered.length ? [...newlyDelivered, ...state.completedOrders] : state.completedOrders,
      cancelledOrders: newlyCancelled.length ? [...newlyCancelled, ...state.cancelledOrders] : state.cancelledOrders,
    });

    if (newlyDelivered.length) void persistHistory(get().completedOrders);

    // Offline: still real, still theirs — just no notification.
    if (state.isOnline) for (const order of newlyAssigned) void notifyNewAssignment(order).catch(() => {});
  }

  // Once per signed-in session: fold the server's delivery history into the
  // local cache, so a reinstall or a new phone still lists past deliveries.
  // The local cache stays for an instant first paint; the server wins per
  // order (orderHistory.ts). A failure retries on the next startSync.
  async function pullServerHistory() {
    historyPulled = true;
    let rows;
    try {
      rows = await fetchAssignmentHistory();
    } catch {
      historyPulled = false;
      return;
    }
    const delivered = rows
      .map(toRiderOrder)
      .filter((o): o is RiderOrder => o !== null && o.status === 'delivered');
    const merged = mergeHistory(get().completedOrders, delivered, MAX_HISTORY);
    if (sameList(get().completedOrders, merged)) return;
    set({ completedOrders: merged });
    void persistHistory(merged);
  }

  // Share a fix every five seconds on active deliveries. Idle riders keep
  // the lower-frequency presence ping used for dispatch.
  function startForegroundPing() {
    stopLocationPing();
    void pingAndRefresh();
    locationPingTimer = setInterval(() => {
      const due = isOnDelivery() ? DELIVERY_PING_INTERVAL_MS : LOCATION_PING_INTERVAL_MS;
      if (Date.now() - lastPingAt >= due - PING_TICK_SLACK_MS) void pingAndRefresh(false);
    }, DELIVERY_PING_INTERVAL_MS);
  }

  // What the phone shows once the server has confirmed a step. Safe to run
  // twice: the assignments poll may have moved the order already.
  function applyStep(orderId: string, kind: PendingKind) {
    const order = get().activeOrders.find((o) => o.id === orderId);
    // A poll that started before this step must not undo it.
    arrivalVersion += 1;
    if (!order) return;
    const sameJob = (o: RiderOrder) => o.id === orderId || (!!order.tripId && o.tripId === order.tripId);

    if (kind === 'pickup') {
      set((state) => ({
        activeOrders: state.activeOrders.map((o) => (o.id === orderId && o.status === 'assigned' ? { ...o, status: 'picked_up' } : o)),
      }));
      if (!isLocalOrder(orderId) && get().isOnline && AppState.currentState === 'active') void pingAndRefresh(false);
      return;
    }

    if (kind === 'arrive') {
      set((state) => ({
        activeOrders: state.activeOrders.map((o) =>
          o.status === 'picked_up' && sameJob(o) ? { ...o, status: 'arrived_at_customer' } : o
        ),
      }));
      return;
    }

    if (kind === 'fail') {
      // The server ends every order of a trip together. A failed job has no
      // local bucket: the assignments poll drops it too (api/orders.ts).
      set((state) => ({ activeOrders: state.activeOrders.filter((o) => !sameJob(o)) }));
      return;
    }

    // The server delivers every active trip leg at once.
    const completedIds = new Set(get().activeOrders.filter(sameJob).map((o) => o.id));
    set((state) => {
      const delivered = state.activeOrders.filter(o => completedIds.has(o.id)).map(o => ({
        ...o, status: 'delivered' as const, deliveredAt: new Date().toISOString(),
        // The customer's tip is paid in full on delivery — keep it on the receipt.
        customerRating: undefined,
      }));
      return {
        activeOrders: state.activeOrders.filter(o => !completedIds.has(o.id)),
        completedOrders: [...delivered, ...state.completedOrders.filter(o => !completedIds.has(o.id))],
      };
    });
    void persistHistory(get().completedOrders);
  }

  // Steps waiting for the server's answer (features/pending/outbox.ts).
  const outbox = createOutbox({
    owner: () => useAuthStore.getState().phone,
    send: ({ orderId, kind, reason }) =>
      kind === 'arrive'
        ? markOrderArrived(orderId)
        : updateOrderStatus(orderId, kind === 'pickup' ? 'out_for_delivery' : kind === 'deliver' ? 'delivered' : 'failed', reason),
    applied: ({ orderId, kind }) => applyStep(orderId, kind),
    rejected: (err) => {
      Alert.alert('Could not update this trip', err instanceof Error ? err.message : 'Please try again.');
      get().syncNow();
    },
    changed: (pending) => set({ pending }),
    read: (owner) => SecureStore.getItemAsync(pendingKey(owner)),
    write: (owner, value) => (value === null ? SecureStore.deleteItemAsync(pendingKey(owner)) : SecureStore.setItemAsync(pendingKey(owner), value)),
    schedule: (run, ms) => {
      const timer = setTimeout(run, ms);
      return () => clearTimeout(timer);
    },
  });
  const resendPending = () => void outbox.load().then(() => outbox.flush());
  onlineStore.subscribe(() => {
    if (onlineStore.getSnapshot()) void outbox.flush();
  });

  return {
  pending: null,
  discardPending: () => void outbox.discard().then(() => get().syncNow()),
  isOnline: false,
  onlineSince: null,
  activeMsToday: 0,
  activeMsDate: '',
  activeOrders: [],
  completedOrders: [],
  cancelledOrders: [],
  isHistoryHydrated: false,
  resumeOnline: false,
  nearbyOffers: [],
  popupOfferId: null,
  openOfferPopup: (orderId) => set({ popupOfferId: orderId }),
  closeOfferPopup: () => set({ popupOfferId: null }),

  hydrateHistory: async () => {
    const [rawHistory, rawActive, rawCancelled, rawActiveOrders, rawOnline] = await Promise.all([
      SecureStore.getItemAsync(HISTORY_KEY),
      SecureStore.getItemAsync(ACTIVE_MS_KEY),
      SecureStore.getItemAsync(CANCELLED_KEY),
      SecureStore.getItemAsync(ACTIVE_ORDERS_KEY),
      SecureStore.getItemAsync(ONLINE_KEY),
    ]);
    // Only carry the stored active-time forward if it's still the same UTC
    // day; a stale date is yesterday's shift → today starts at 0.
    let activeMsToday = 0;
    let activeMsDate = todayKey();
    if (rawActive) {
      const parsed = JSON.parse(rawActive) as { ms: number; date: string };
      if (parsed.date === activeMsDate) activeMsToday = parsed.ms;
    }
    set({
      completedOrders: rawHistory ? dedupById(JSON.parse(rawHistory) as RiderOrder[]) : [],
      cancelledOrders: rawCancelled ? dedupById(JSON.parse(rawCancelled) as RiderOrder[]) : [],
      // Restored for an instant cold-launch view; the 12s poll reconcile
      // rebuilds this from server rows and drops anything stale.
      activeOrders: rawActiveOrders ? dedupById(JSON.parse(rawActiveOrders) as RiderOrder[]) : [],
      isHistoryHydrated: true,
      resumeOnline: rawOnline === 'true',
      activeMsToday,
      activeMsDate,
    });
  },

  startSync: () => {
    if (pollTimer) return; // already running
    // Runs at boot and on every return to the foreground.
    resendPending();
    void syncAssignments();
    if (!historyPulled) void pullServerHistory();
    pollTimer = setInterval(() => void syncAssignments(), POLL_INTERVAL_MS);
  },

  stopSync: () => {
    if (pollTimer) {
      clearInterval(pollTimer);
      pollTimer = null;
    }
  },

  // Push-driven refreshes (features/push-notifications): skip the wait for
  // the next poll tick. syncNow only runs while the poll itself is allowed
  // to (an approved, signed-in rider), so a push can't start syncing early.
  syncNow: () => {
    if (pollTimer) void syncAssignments();
  },
  refreshOffers: () => (get().isOnline ? pingAndRefresh() : Promise.resolve()),

  goOnline: async () => {
    // Presence dispatch is pointless without location: pingAndRefresh below
    // no-ops forever with no GPS fix, so an ungated goOnline flips the rider
    // to "online" while nearby_online_riders never sees them — a silent dead
    // state, no offers, no signal why. Gate the whole thing on the foreground
    // grant here (the one place every caller routes through) and return
    // whether we actually went online, so a tap can surface the denial.
    // Silent check first: goOnline also runs automatically (boot resume,
    // auto-online), and a needless request flashes the system permission
    // screen on Android (see riderLocation.ts hasLocationPermission).
    const granted = (await hasLocationPermission()) || (await requestLocationPermission());
    if (!granted) return false;

    // An admin-suspended rider (riders.is_active=false) is refused by PATCH
    // /rider/status with RIDER_SUSPENDED — surface that as the suspended
    // screen instead of a silent "online" that dispatch never sees. Any other
    // failure (network) is left to the ping loop below, as before.
    const suspended = await updateRiderStatus({ status: 'online' }).then(
      () => false,
      (err: unknown) => handleSuspended(err),
    );
    if (suspended) return false;

    set((state) => {
      // Already online → don't restart the session clock. Fresh online →
      // stamp onlineSince, and if the banked total is from an earlier day,
      // reset it now (midnight refresh) before this shift adds to it.
      if (state.isOnline) return state;
      const today = todayKey();
      // Persist so a reopen resumes online (read back as resumeOnline in
      // hydrate). Clear resumeOnline here so the one-shot boot resume can't
      // re-fire.
      void SecureStore.setItemAsync(ONLINE_KEY, 'true');
      return {
        isOnline: true,
        onlineSince: Date.now(),
        resumeOnline: false,
        activeMsToday: carryOverActiveMs(state.activeMsToday, state.activeMsDate, today),
        activeMsDate: today,
      };
    });

    // One real ping-and-refresh loop (pingAndRefresh/startForegroundPing,
    // hoisted above) reports position + pulls nearbyOffers. Dedupe rule: while
    // FOREGROUNDED the foreground ping is the SOLE /rider/status writer, so the
    // background-location task is NOT started here — it starts only when the
    // app backgrounds (syncLoopsToAppState), never alongside the foreground
    // ping. goOnline only ever runs foregrounded (a tap, or the boot resume),
    // so this is always the foreground case.
    startForegroundPing();
    track('went_online');
    return true;
  },

  syncLoopsToAppState: (next) => {
    // ONE source of truth for which loops run (presenceLoops.loopPlan), driven
    // by the single AppState listener in useAutoOnline. Pauses the 12s poll +
    // 20s ping on background (battery/data), resumes on foreground, and flips
    // the sole /rider/status writer between the foreground ping (foregrounded)
    // and the background task (backgrounded) so there's never a double PATCH.
    const plan = loopPlan(normalizeAppState(next), get().isOnline);
    if (plan.assignmentPoll) get().startSync();
    else get().stopSync();
    if (plan.presencePing) startForegroundPing();
    else stopLocationPing();
    if (plan.backgroundWriter) void startBackgroundLocation();
    else void stopBackgroundLocation();
  },

  goOffline: () => {
    if (get().isOnline) track('went_offline');
    set((state) => {
      // Bank this session's elapsed time into today's total, then freeze
      // (onlineSince cleared → useActiveMsToday adds nothing live). Persist
      // so a restart keeps it. ponytail: a shift spanning midnight banks the
      // whole session into the new day rather than splitting at 00:00 — a
      // daily active-time readout doesn't need boundary-exact accounting.
      const today = todayKey();
      const sessionMs = state.onlineSince ? Date.now() - state.onlineSince : 0;
      const activeMsToday = carryOverActiveMs(state.activeMsToday, state.activeMsDate, today) + sessionMs;
      void SecureStore.setItemAsync(ACTIVE_MS_KEY, JSON.stringify({ ms: activeMsToday, date: today }));
      void SecureStore.setItemAsync(ONLINE_KEY, 'false');
      return { isOnline: false, onlineSince: null, resumeOnline: false, nearbyOffers: [], popupOfferId: null, activeMsToday, activeMsDate: today };
    });
    stopLocationPing();
    void stopBackgroundLocation();
    void updateRiderStatus({ status: 'offline' }).catch(() => {});
  },

  // Sign-out on a shared phone: the next rider must not see this rider's
  // orders (customer names and addresses) or inherit their online shift.
  // Runs before the auth tokens are cleared so the offline report can still
  // authenticate. History is not lost: the server copy comes back on the
  // next sign-in (pullServerHistory).
  resetForSignOut: async () => {
    const wasOnline = get().isOnline;
    get().stopSync();
    stopLocationPing();
    historyPulled = false;
    // The saved step stays on the phone for this rider's next sign-in.
    outbox.reset();
    set({
      isOnline: false, onlineSince: null, resumeOnline: false, nearbyOffers: [], popupOfferId: null,
      activeOrders: [], completedOrders: [], cancelledOrders: [],
      activeMsToday: 0, activeMsDate: todayKey(),
    });
    await Promise.all([
      stopBackgroundLocation().catch(() => {}),
      wasOnline ? updateRiderStatus({ status: 'offline' }).catch(() => {}) : Promise.resolve(),
      ...[HISTORY_KEY, CANCELLED_KEY, ACTIVE_ORDERS_KEY, ONLINE_KEY, ACTIVE_MS_KEY].map((key) => SecureStore.deleteItemAsync(key).catch(() => {})),
    ]);
  },

  acceptOffer: async (orderId) => {
    const result = await acceptDispatchOffer(orderId);
    if (result.ok) {
      // Optimistic removal, then pull the won order into activeOrders now
      // instead of waiting up to POLL_INTERVAL_MS for the next poll.
      set((state) => ({ nearbyOffers: state.nearbyOffers.filter((o) => o.orderId !== orderId), popupOfferId: state.popupOfferId === orderId ? null : state.popupOfferId }));
      get().syncNow();
    } else if (result.alreadyTaken) {
      // Lost the race — this offer is gone regardless of who got it. The popup
      // stays open on its own copy to say so until the rider closes it.
      set((state) => ({ nearbyOffers: state.nearbyOffers.filter((o) => o.orderId !== orderId) }));
    }
    return result;
  },

  advanceOrderStatus: async (orderId) => {
    const order = get().activeOrders.find((o) => o.id === orderId);
    if (!order) return;
    const kind: PendingKind = order.status === 'assigned' ? 'pickup' : order.status === 'picked_up' ? 'arrive' : 'deliver';
    // Local demo orders move on-device only — no backend row to update.
    if (isLocalOrder(orderId)) applyStep(orderId, kind);
    else await outbox.submit({ orderId, kind });
  },

  cancelOrder: async (orderId, reason) => {
    // Real transition — only valid while still 'packed' (this app's own
    // 'assigned'), same rule CancelOrderModal's own placement already
    // assumes (only ever shown pre-pickup). A rejection here (already
    // picked up, not actually this rider's order, etc.) is a real 403/409
    // from the backend — thrown straight through, not swallowed, so the
    // screen that called this can Alert the real reason instead of
    // silently pretending it worked.
    if (!isLocalOrder(orderId)) await updateOrderStatus(orderId, 'cancelled', reason);

    set((state) => {
      const order = state.activeOrders.find((o) => o.id === orderId);
      if (!order) return state;
      return {
        activeOrders: state.activeOrders.filter((o) => o.id !== orderId),
        // Same id-reuse dedupe as the delivered path above.
        cancelledOrders: [{ ...order, status: 'cancelled', cancelReason: reason }, ...state.cancelledOrders.filter((o) => o.id !== orderId)],
      };
    });
  },

  failOrder: async (orderId, reason) => {
    // out_for_delivery -> failed. reason is a code from
    // RIDER_DELIVERY_FAILURE_REASONS (@gloceries/shared), validated server-side.
    if (isLocalOrder(orderId)) applyStep(orderId, 'fail');
    else await outbox.submit({ orderId, kind: 'fail', reason });
  },

  };
});

// Persist the in-hand and cancelled lists whenever they change, from any
// mutation path — one place instead of a persist call at every mutation.
// Ref-equality: each mutation replaces the array, so unrelated ticks
// (nearbyOffers, timers, online flag) never trigger a write. completedOrders
// keeps its own explicit persist (write only on newlyDelivered).
useRiderOrdersStore.subscribe((state, prev) => {
  if (state.activeOrders !== prev.activeOrders) void persistActive(state.activeOrders);
  if (state.cancelledOrders !== prev.cancelledOrders) void persistCancelled(state.cancelledOrders);
});

// Runnable self-check for sameList (the #22 ref-preservation guard). No test
// runner here — a __DEV__ assert block is the smallest thing that fails loudly
// if the comparison regresses. Stripped from production bundles.
if (__DEV__) {
  const a = [{ id: 'x', status: 'assigned' }];
  console.assert(sameList(a, a) === true, 'same reference is unchanged');
  console.assert(sameList([{ id: 'x', status: 'assigned' }], [{ id: 'x', status: 'assigned' }]) === true, 'identical content is unchanged');
  console.assert(sameList([{ id: 'x', status: 'assigned' }], [{ id: 'x', status: 'picked_up' }]) === false, 'a status change is a change');
  console.assert(sameList([{ id: 'x' }], [{ id: 'x' }, { id: 'y' }]) === false, 'added item is a change');
}
