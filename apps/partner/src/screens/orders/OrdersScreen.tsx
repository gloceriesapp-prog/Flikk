import { usePrivateQueryScope } from '../../network/usePrivateQueryScope';
import { useFocusEffect } from '@react-navigation/native';
// Order queue (P2) — this app's home screen. Reached first on app open
// (see AppNavigator.tsx's initialRouteName) and via push-notification tap
// once notifications exist. "Mark Packed" (labeled "Accept Order" on the
// card, see OrderCard.tsx) is the only status transition this app is
// allowed to trigger — see data.ts and specs/02-partner-app/flows.md.
//
// Order state itself lives in ../../store/useOrdersStore.ts now, not local
// useState — OrderDetailScreen (P3) needs to read and act on the same
// orders. This screen just renders what the store holds.

import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../../api/client';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BottomNavBar } from '../../components/BottomNavBar/BottomNavBar';
import { fetchTodayStats } from '../../api/stats';
import { useChangeStoreLocation } from '../../hooks/useChangeStoreLocation';
import { useOrdersStore } from '../../store/useOrdersStore';
import { useStoreProfileStore } from '../../store/useStoreProfileStore';
import { useFocusedPoll } from '../../features/foreground-refresh/useFocusedPoll';
import { msUntilNextIstMidnight } from '../../utils/nextIstMidnight';
import type { PartnerOrder, PartnerOrderStatus } from './data';
import { scheduledQueue } from '../../features/scheduled-orders';
import { OrderCard } from './components/OrderCard';
import { OrderStatusFilter, type OrderStatusFilterValue } from './components/OrderStatusFilter';
import { ProfileSetupBanner } from './components/ProfileSetupBanner';
import { fetchPayoutAccount, PAYOUT_ACCOUNT_QUERY_KEY } from '../../api/payouts';
import { StoreProfileHeader } from './components/StoreProfileHeader';
import { TodayStatsCard } from './components/TodayStatsCard';
import type { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'Orders'>;

// Same flat gray apps/partner's own Payouts screen uses (PayoutsScreen.tsx
// — itself matching apps/customer's checkout flow, CheckoutScreen.tsx's
// `#F1F2F4`) — cards (OrderCard, TodayStatsCard) stay solid white on top
// of it, same contrast relationship as those screens, per an explicit ask
// to match it here too.
const PAGE_BG = '#F1F2F4';

// One entry per real order status this screen ever shows, in display
// order — the section title is only rendered when the "All" filter is
// active, so this table is the single place that owns both.
// 'New Orders' are quick orders to accept now; 'Scheduled' holds orders
// booked for a later slot (not yet packed), soonest slot first.
type StatusGroup = { status: PartnerOrderStatus; filterValue: OrderStatusFilterValue; sectionTitle: string; pick?: (orders: PartnerOrder[]) => PartnerOrder[] };
const STATUS_GROUPS: StatusGroup[] = [
  { status: 'placed', filterValue: 'placed', sectionTitle: 'New Orders', pick: (orders) => orders.filter((order) => order.status === 'placed' && !order.scheduled) },
  { status: 'placed', filterValue: 'scheduled', sectionTitle: 'Scheduled', pick: scheduledQueue },
  { status: 'packed', filterValue: 'packed', sectionTitle: 'Packed' },
  { status: 'out_for_delivery', filterValue: 'out_for_delivery', sectionTitle: 'Out for Delivery' },
  { status: 'delivered', filterValue: 'delivered', sectionTitle: 'Delivered' },
  // Terminal-negative — rider couldn't complete the drop after pickup, the
  // owner's stock left the shop and didn't land. Trails 'delivered' so the
  // finished states sit together at the bottom.
  { status: 'failed', filterValue: 'failed', sectionTitle: 'Failed' },
];

export function OrdersScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const queryScope = usePrivateQueryScope();
  const orders = useOrdersStore((state) => state.orders);
  const acknowledgeOrder = useOrdersStore((state) => state.acknowledgeOrder);
  const markPacked = useOrdersStore((state) => state.markPacked);
  const loadOrders = useOrdersStore((state) => state.loadOrders);
  const queueError = useOrdersStore(state => state.error);
  const lastUpdatedAt = useOrdersStore(state => state.lastUpdatedAt);
  const queueLoading = useOrdersStore(state => state.loading);
  const nextCursor = useOrdersStore(state => state.nextCursor);
  const loadMore = useOrdersStore(state => state.loadMore);
  // Defaults to New Orders, not All — the screen a shop owner opens
  // should lead with what needs their action, not a mixed list they have
  // to scan through to find it.
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilterValue>('placed');
  const profile = useStoreProfileStore((state) => state.profile);
  const toggleOpen = useStoreProfileStore((state) => state.toggleOpen);
  const loadProfile = useStoreProfileStore((state) => state.loadProfile);
  const changeStoreLocation = useChangeStoreLocation();

  useFocusEffect(useCallback(() => {
    void loadProfile();
    void loadOrders().catch(() => {});
  }, [loadProfile, loadOrders]));

  // Order updates use the foreground digest loop (features/incoming-order-alert/
  // useOrderPolling, mounted app-wide for an approved session), but the store
  // profile — the Open/Closed state and admin-suspension banner this screen's
  // header shows — is otherwise fetch-on-focus only. Poll it while focused so
  // a suspension / re-activation done in admin lands without a manual pull.
  useFocusedPoll(loadProfile, 25_000);

  // Real IST-calendar-day-scoped stats (api/stats.ts, GET /partner/stats/
  // today) — replaces the old client-side derivation from useOrdersStore's
  // queue, which had no date scoping at all (see TodayStatsCard.tsx's own
  // former header note on that bug).
  const queryClient = useQueryClient();
  const { data: todayStats } = useQuery({
    queryKey: ['stats-today', queryScope],
    queryFn: fetchTodayStats,
    // Cheap server aggregate — a periodic refetch so these numbers never sit
    // at the global staleTime. Queue changes also invalidate these totals.
    // React Query pauses intervals while the app is backgrounded.
    refetchInterval: 30_000,
  });
  const { data: payoutAccount } = useQuery({ queryKey: [...PAYOUT_ACCOUNT_QUERY_KEY, queryScope], queryFn: fetchPayoutAccount });

  // Stats-affecting projection of the queue — each order's id + status. This
  // string changes exactly when an event that moves TodayStatsCard's numbers
  // happens: a new order (pending++), markPacked/reject (pending−−), or an
  // order reaching 'delivered' (earning + orders-today — useOrdersStore's own
  // justDelivered transition is what flips that status here). zustand only
  // re-renders this selector when the string genuinely changes, so the
  // invalidate effect below fires on those transitions, not on every poll
  // that returns an unchanged queue.
  const orderStatusSignature = useOrdersStore((state) =>
    state.orders.map((order) => `${order.id}:${order.status}`).join('|'),
  );

  // Real day-boundary refresh, not a periodic poll — schedules exactly at
  // the next real IST midnight (utils/nextIstMidnight.ts) and reschedules
  // itself for the following day each time it fires, so a store owner who
  // leaves this screen open across midnight sees today's numbers reset to
  // the new day on their own instead of showing yesterday's stats until
  // the next manual reload.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function scheduleMidnightRefresh() {
      timer = setTimeout(() => {
        void queryClient.invalidateQueries({ queryKey: ['stats-today'] });
        scheduleMidnightRefresh();
      }, msUntilNextIstMidnight());
    }
    scheduleMidnightRefresh();
    return () => clearTimeout(timer);
  }, [queryClient]);

  // Keep ['stats-today'] in step with the queue the instant it changes, not
  // only on the 30s refetchInterval above — Pending drops the moment an order
  // is packed/rejected, and Today's earning jumps the moment a delivery lands.
  // Driven off orderStatusSignature (above), so it reacts to exactly the
  // mark-packed/reject mutations and the just-delivered transition. Separate
  // from the IST-midnight invalidate above, which owns the day rollover, not
  // intra-day transitions.
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: ['stats-today'] });
  }, [orderStatusSignature, queryClient]);

  // OrderCard's own onMarkPacked expects a plain (orderId) => void — this
  // wraps the store's real, throwing action so a failed PATCH surfaces as
  // an alert instead of an unhandled rejection (same "never bare `void
  // asyncCall()`" rule this app already learned the hard way, see
  // features/incoming-order-alert's own note on that exact bug class).
  function handleMarkPacked(orderId: string) {
    markPacked(orderId).catch((err) => {
      Alert.alert('Could not update order', err instanceof ApiError ? err.message : 'Please try again.');
    });
  }

  const visibleGroups = STATUS_GROUPS.filter(
    (group) => statusFilter === 'all' || statusFilter === group.filterValue
  ).map((group) => ({ ...group, orders: group.pick ? group.pick(orders) : orders.filter((order) => order.status === group.status) }));

  return (
    <View className="flex-1" style={{ backgroundColor: PAGE_BG }}>
      {/* Scroll the header with the queue in short windows; reserve room
          for the fixed bottom navigation, including its safe-area inset. */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 96 }}
      >
      {/* Flat gray page, no gradient wash behind the header. Stat boxes
          still read as cards on their own (solid white + shadow), same
          layout/spacing as before, just a gray backdrop under everything
          now instead of white. */}
      <StoreProfileHeader
        profile={profile}
        onToggleOpen={toggleOpen}
        onPressLocation={changeStoreLocation}
        onPressSettings={() => navigation.navigate('StoreSettings')}
        // No notifications backend yet (specs/05-platform/notifications.md)
        // — stubbed rather than silently doing nothing, same convention as
        // apps/customer's HomeSearchBar mic icon.
        onPressNotifications={() => { }}
      />

      {profile.id.length > 0 && (
        <ProfileSetupBanner profile={profile} hasPayoutAccount={payoutAccount ? payoutAccount.method !== null : undefined} onPress={() => navigation.navigate('StoreSettings')} />
      )}

      <View className="pb-1">
        {queueError && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retry orders"
            accessibilityState={{ disabled: queueLoading, busy: queueLoading }}
            disabled={queueLoading}
            onPress={() => void loadOrders().catch(() => {})}
            className="mx-5 gap-2 rounded-2xl bg-white p-4"
          >
            <Text accessibilityLiveRegion="polite" className="font-semibold text-danger">
              {queueLoading ? 'Retrying your orders…' : 'Could not refresh orders'}
            </Text>
            <Text className="text-sm text-ink/70">
              {queueLoading ? 'Reconnecting to your store.' : queueError}
              {!queueLoading && lastUpdatedAt ? ' Showing the last update.' : ''}
            </Text>
            {!queueLoading && <Text className="font-semibold text-primary">Tap to retry</Text>}
          </Pressable>
        )}
        <TodayStatsCard
          orderCount={todayStats?.ordersToday ?? 0}
          pendingCount={todayStats?.pendingToday ?? 0}
          earningTotal={todayStats?.earningToday ?? 0}
        />
      </View>


      <View className="mx-5 mt-3 flex-row items-center justify-between">
        <Text className="text-[13px] text-ink/60 font-medium">{lastUpdatedAt ? `Updated ${new Date(lastUpdatedAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}` : 'Checking your orders…'}</Text>
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('OrderHistory')}><Text className="text-[13px] font-semibold text-primary">History & issues</Text></Pressable>
      </View>
      <View className="py-3">
        <OrderStatusFilter
          // New Orders → Packed → Out for Delivery → Delivered → All, in
          // that order — pending-action states lead, the finished/catch-all
          // states trail. Same priority as the default selection above.
          options={[
            ...STATUS_GROUPS.map((group) => ({
              value: group.filterValue,
              label: group.sectionTitle,
              count: group.status === 'delivered' || group.status === 'failed' ? undefined
                : (group.pick ? group.pick(orders) : orders.filter((order) => order.status === group.status)).length,
            })),
            { value: 'all', label: 'All Orders', count: orders.length },
          ]}
          selected={statusFilter}
          onSelect={value => {
            if (value === 'delivered' || value === 'failed') navigation.navigate('OrderHistory', { status: value });
            else setStatusFilter(value);
          }}
        />
      </View>


      {orders.length === 0 ? (
        <View className="flex-1 items-center justify-center px-16 py-6" style={{ minHeight: 160 }}>
          <Text accessibilityLiveRegion="polite" className="text-center text-[15px] font-semibold leading-[21px] text-ink">
            {queueError ? 'Could not load your orders' : queueLoading ? 'Checking for orders…' : 'No active orders right now'}
          </Text>
          <Text className="mt-2 text-center text-[13px] font-medium leading-[19px] text-ink/60">
            {queueError ? 'Check your connection, then tap Retry above.' : queueLoading ? 'We’re checking your store’s latest orders.' : 'New orders will appear here. View past orders in History & issues.'}
          </Text>
        </View>
      ) : (
        <View className="gap-3 px-5">
          {visibleGroups.map(
            (group) =>
              group.orders.length > 0 && (
                <View key={group.filterValue} className="gap-3">
                  {statusFilter === 'all' && (
                    <Text className="mt-1 text-lg font-medium text-ink">{group.sectionTitle}</Text>
                  )}
                  {group.orders.map((order) => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      onAcknowledge={(id, readyMinutes) => { void acknowledgeOrder(id, readyMinutes).catch(err => Alert.alert('Could not accept order', err instanceof Error ? err.message : 'Please retry.')); }}
                      onMarkPacked={handleMarkPacked}
                      onViewOrder={() => navigation.navigate('OrderDetail', { orderId: order.id })}
                    />
                  ))}
                </View>
              )
          )}
          {nextCursor && <Pressable className="rounded-2xl bg-white p-4" disabled={queueLoading} onPress={() => void loadMore().catch(() => {})}><Text className="text-center font-semibold text-primary">{queueLoading ? 'Finding more orders…' : 'Show more active orders'}</Text></Pressable>}
        </View>
      )}
      </ScrollView>

      <BottomNavBar />
    </View>
  );
}
