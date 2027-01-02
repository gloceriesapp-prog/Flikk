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

import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BottomNavBar } from '../../components/BottomNavBar/BottomNavBar';
import { useOrdersStore } from '../../store/useOrdersStore';
import { useStoreProfileStore } from '../../store/useStoreProfileStore';
import { useFocusedPoll } from '../../features/foreground-refresh/useFocusedPoll';
import type { PartnerOrder, PartnerOrderStatus } from './data';
import { scheduledQueue } from '../../features/scheduled-orders';
import { OrderCard } from './components/OrderCard';
import { OrderStatusFilter, type OrderStatusFilterValue } from './components/OrderStatusFilter';
import { ProfileSetupBanner } from './components/ProfileSetupBanner';
import { fetchPayoutAccount, PAYOUT_ACCOUNT_QUERY_KEY } from '../../api/payouts';
import { StoreProfileHeader } from './components/StoreProfileHeader';
import { EmptyOrderSearch } from './components/EmptyOrderSearch';
import type { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'Orders'>;

// Same flat gray apps/partner's own Payouts screen uses (PayoutsScreen.tsx
// — itself matching apps/customer's checkout flow, CheckoutScreen.tsx's
// `#F1F2F4`) — order cards stay solid white on top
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

  const { data: payoutAccount } = useQuery({ queryKey: [...PAYOUT_ACCOUNT_QUERY_KEY, queryScope], queryFn: fetchPayoutAccount });

  const visibleGroups = STATUS_GROUPS.filter(
    (group) => statusFilter === 'all' || statusFilter === group.filterValue
  ).map((group) => ({ ...group, orders: group.pick ? group.pick(orders) : orders.filter((order) => order.status === group.status) }));

  return (
    <View className="flex-1" style={{ backgroundColor: PAGE_BG }}>
      <StoreProfileHeader
        profile={profile}
        onToggleOpen={toggleOpen}
        onPressSearch={() => navigation.navigate('OrderHistory', { status: undefined })}
        onPressSettings={() => navigation.navigate('StoreSettings')}
      />
      {/* Keep availability/search/profile fixed while the order queue scrolls.
          Reserve room for bottom navigation and its safe-area inset. */}
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 96 }}
      >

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
        <EmptyOrderSearch
          error={queueError}
          hasLoaded={lastUpdatedAt !== null}
          storeReady={profile.id.length > 0}
          acceptingOrders={profile.isOpen && !profile.adminSuspended}
        />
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
                      onAcknowledge={acknowledgeOrder}
                      onMarkPacked={markPacked}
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
