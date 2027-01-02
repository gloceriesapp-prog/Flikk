import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { BottomNavBar } from '../../components/BottomNavBar/BottomNavBar';
import { fetchPayoutEarnings, fetchPayoutPage, type PayoutPeriod } from '../../api/payouts';
import { useFocusedPoll } from '../../features/foreground-refresh/useFocusedPoll';
import { usePrivateQueryScope } from '../../network/usePrivateQueryScope';
import { useStoreProfileStore } from '../../store/useStoreProfileStore';
import { colors } from '../../theme/tokens';
import { toWeeklyPayout } from './data';
import { PayoutBalanceCard } from './components/PayoutBalanceCard';
import { PayoutStatusFilter, type PayoutStatusFilterValue } from './components/PayoutStatusFilter';
import { PayoutWeekCard } from './components/PayoutWeekCard';
import type { AppStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<AppStackParamList, 'Payouts'>;
const PAGE_BG = '#F1F2F4';

export function PayoutsScreen({ navigation }: Props) {
  const queryScope = usePrivateQueryScope();
  const client = useQueryClient();
  const profile = useStoreProfileStore(state => state.profile);
  const [period, setPeriod] = useState<PayoutPeriod>('today');
  const [statusFilter, setStatusFilter] = useState<PayoutStatusFilterValue>('all');
  const query = useInfiniteQuery({ queryKey: ['payouts', queryScope], initialPageParam: '',
    queryFn: ({ pageParam }) => fetchPayoutPage(pageParam || undefined),
    getNextPageParam: page => page.nextCursor ?? undefined, refetchOnWindowFocus: false });
  const report = useQuery({ queryKey: ['payout-report', queryScope, period],
    queryFn: () => fetchPayoutEarnings(period), staleTime: 30_000, refetchOnWindowFocus: false });

  useFocusEffect(useCallback(() => {
    void client.invalidateQueries({ queryKey: ['payout-report', queryScope] });
    void client.invalidateQueries({ queryKey: ['payouts', queryScope] });
  }, [client, queryScope]));
  const refetchReport = report.refetch;
  const refetchPayouts = query.refetch;
  const refresh = useCallback(() => { void refetchReport(); void refetchPayouts(); }, [refetchReport, refetchPayouts]);
  useFocusedPoll(refresh, 30_000);

  // Every real payout row stays in history; the balance is a separate report.
  const payouts = (query.data?.pages.flatMap(page => page.items) ?? []).map(toWeeklyPayout);
  const paidCount = payouts.filter(payout => payout.status === 'paid').length;
  const pendingCount = payouts.length - paidCount;
  const visibleHistory = payouts.filter(payout => statusFilter === 'all' || (statusFilter === 'paid') === (payout.status === 'paid'));

  return (
    <View className="flex-1 pt-safe" style={{ backgroundColor: PAGE_BG }}>
      <View className="px-5 pb-4 pt-3"><Text className="text-2xl font-semibold text-ink">Payouts</Text></View>
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pb-28">
        <PayoutBalanceCard period={period} onPeriodChange={setPeriod} report={report.data}
          loading={report.isPending} error={report.isError} onRetry={() => { void report.refetch(); }}
          storeName={profile.storeName} storeCode={profile.storeCode}
          onOrders={() => navigation.navigate('OrderHistory')}
          onPayoutDetails={() => navigation.navigate('StoreSettings')}
          onHelp={() => navigation.navigate('Support', { compose: true })} />

        <View className="mt-2 gap-3">
          <Text className="text-[18px] font-semibold text-ink">Transaction history</Text>
          <PayoutStatusFilter options={[
            { value: 'all', label: 'All', count: payouts.length },
            { value: 'paid', label: 'Paid', count: paidCount },
            { value: 'pending', label: 'Pending', count: pendingCount },
          ]} selected={statusFilter} onSelect={setStatusFilter} />
        </View>

        {query.isPending ? <ActivityIndicator color={colors.ink} className="my-10" />
          : query.isError && payouts.length === 0 ? (
            <Pressable onPress={() => { void query.refetch(); }} accessibilityRole="button" className="items-center py-8">
              <Text className="font-semibold text-ink">Couldn’t load payouts. Tap to retry</Text>
            </Pressable>
          ) : visibleHistory.length > 0 ? visibleHistory.map(payout => <PayoutWeekCard key={payout.id} payout={payout} />) : (
            <View className="items-center gap-2 py-8">
              <Text className="text-[14px] font-semibold text-ink/75">{statusFilter === 'pending' ? 'No pending payouts' : statusFilter === 'paid' ? 'No paid payouts' : 'No payout history yet'}</Text>
              <Text className="text-center text-[12px] font-medium text-ink/45">Your payout history will appear here.</Text>
            </View>
          )}
        {query.hasNextPage && (
          <Pressable disabled={query.isFetchingNextPage} onPress={() => { void query.fetchNextPage(); }} accessibilityRole="button" className="items-center py-4">
            <Text className="font-semibold text-ink">{query.isFetchingNextPage ? 'Loading…' : query.isFetchNextPageError ? 'Retry loading more' : 'Load more payouts'}</Text>
          </Pressable>
        )}
        {query.isError && payouts.length > 0 && <Pressable onPress={() => { void query.refetch(); }} accessibilityRole="button" className="items-center py-4"><Text className="font-semibold text-ink">Couldn’t refresh payouts. Tap to retry</Text></Pressable>}
      </ScrollView>
      <BottomNavBar />
    </View>
  );
}
