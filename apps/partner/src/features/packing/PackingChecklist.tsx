import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { uuid } from 'expo-modules-core';
import { ApiError } from '../../api/client';
import { fetchOrderDetail, savePacking, type PackingCommand } from '../../api/orders';
import { mapApiOrder, type PartnerOrder } from '../../screens/orders/data';
import { OrderDetailItemRow } from '../../screens/order-detail/components/OrderDetailItemRow';
import { useOrdersStore } from '../../store/useOrdersStore';
import { useAuthStore } from '../../store/useAuthStore';
import { colors } from '../../theme/tokens';
import { checklistProgress } from './checklist';

interface Props { initialOrder: PartnerOrder; onClose: () => void; onReady: () => Promise<void> }
// One in-flight checklist operation per order, across Home and detail dialogs.
const writing = new Set<string>();
export function PackingChecklist({ initialOrder, onClose, onReady }: Props) {
  const [order, setOrder] = useState(initialOrder);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<PackingCommand | null>(null);
  const mounted = useRef(true);
  const [epoch] = useState(() => useAuthStore.getState().sessionEpoch);
  const session = useAuthStore(state => state.sessionEpoch);
  const current = () => mounted.current && epoch === useAuthStore.getState().sessionEpoch;
  const progress = checklistProgress(order);
  const locked = busy || loading || pending != null;
  const editable = order.status === 'placed' && order.acceptedAtTimestamp != null;

  async function refresh() {
    if (!current()) return;
    setLoading(true);
    try {
      const row = await fetchOrderDetail(initialOrder.id);
      if (!current()) return;
      setOrder(mapApiOrder(row, [row]));
      useOrdersStore.getState().mergePackingOrder(row);
      setError(null);
    } catch (cause) { if (current()) setError(cause instanceof Error ? cause.message : 'Could not load checklist.'); }
    finally { if (current()) setLoading(false); }
  }
  useEffect(() => {
    mounted.current = true;
    void fetchOrderDetail(initialOrder.id).then(row => {
      if (!current()) return;
      setOrder(mapApiOrder(row, [row]));
      useOrdersStore.getState().mergePackingOrder(row);
    }).catch(cause => { if (current()) setError(cause instanceof Error ? cause.message : 'Could not load checklist.'); })
      .finally(() => { if (current()) setLoading(false); });
    return () => { mounted.current = false; };
    // The dialog is keyed by order ID and captures the account epoch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function write(command: PackingCommand) {
    if (!current() || writing.has(order.id)) return;
    writing.add(order.id); setPending(command); setBusy(true); setError(null);
    try {
      const row = await savePacking(order.id, command);
      if (!current()) return;
      setPending(null);
      setOrder(mapApiOrder(row, [row]));
      useOrdersStore.getState().mergePackingOrder(row);
      if (row.status === 'cancelled') {
        Alert.alert('No items available', 'This store’s order was cancelled. The customer’s amount and stock have been updated.');
        onClose();
      }
    } catch (cause) {
      if (!current()) return;
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) {
        setPending(null);
        await refresh();
      }
      setError(cause instanceof Error ? cause.message : 'Could not save. Retry the same action.');
    } finally {
      writing.delete(order.id);
      if (current()) setBusy(false);
    }
  }
  function command(lineId: string, action: 'pick' | 'unavailable', picked?: boolean) {
    if (!current() || locked || !editable || order.packingRevision == null) return;
    void write({ lineId, action, picked, revision: order.packingRevision, key: uuid.v4() });
  }
  function unavailable(lineId: string, name: string) {
    if (!current() || locked || !editable) return;
    Alert.alert('Item not available?', `Remove all ordered units of ${name}? This pack will be marked out of stock. The server will update the customer’s bill and arrange any refund due.`, [
      { text: 'Keep item', style: 'cancel' }, { text: 'Not available', style: 'destructive', onPress: () => command(lineId, 'unavailable') },
    ]);
  }
  async function ready() {
    if (!current() || locked || !progress.ready || !editable || writing.has(order.id)) return;
    writing.add(order.id); setBusy(true); setError(null);
    try { await onReady(); if (current()) onClose(); }
    catch (cause) { if (current()) { await refresh(); setError(cause instanceof Error ? cause.message : 'Could not mark ready.'); } }
    finally { writing.delete(order.id); if (current()) setBusy(false); }
  }
  return <Modal visible={session === epoch} animationType="slide" onRequestClose={() => { if (current() && !busy) onClose(); }}>
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }}>
      <View className="gap-2 border-b border-gray-100 px-5 pb-4 pt-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-xl font-semibold text-ink">Pick order</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close checklist" disabled={busy} onPress={() => { if (current()) onClose(); }} className="min-h-12 justify-center px-3"><Text className="font-semibold text-primary">Done</Text></Pressable>
        </View>
        <Text className="text-sm text-ink">ID: {order.orderNumber}</Text>
        <Text accessibilityLiveRegion="polite" className="text-sm text-ink/60">{progress.total} items · {progress.picked} picked · {progress.unavailable} unavailable</Text>
        <View className="h-1.5 overflow-hidden rounded-full bg-gray-100"><View style={{ height: '100%', width: `${progress.total ? progress.resolved / progress.total * 100 : 0}%`, backgroundColor: colors.primary }} /></View>
        <Text className="text-xs text-ink/60">Tap each item after picking its full quantity.</Text>
      </View>
      {loading && <ActivityIndicator color={colors.primary} accessibilityLabel="Loading checklist" />}
      <FlatList data={order.items} keyExtractor={(item, index) => item.id ?? String(index)} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }} renderItem={({ item }) => {
        const removed = item.packingState === 'unavailable';
        return <View className="border-b border-gray-100 py-2" style={{ opacity: removed ? 0.55 : 1 }}>
          <Pressable accessibilityRole="checkbox" accessibilityLabel={`${item.name}, quantity ${item.quantity}, ${item.unit}`} accessibilityState={{ checked: item.packingState === 'picked', disabled: locked || removed || !editable }} disabled={locked || removed || !editable || !item.id}
            onPress={() => command(item.id!, 'pick', item.packingState !== 'picked')} className="flex-row items-center gap-3">
            <View className="h-7 w-7 items-center justify-center rounded-lg border" style={{ borderColor: colors.primary, backgroundColor: item.packingState === 'picked' ? colors.primary : colors.white }}>
              <Text style={{ color: colors.white, fontWeight: '700' }}>{item.packingState === 'picked' ? '✓' : ''}</Text>
            </View>
            <View className="flex-1"><OrderDetailItemRow item={item} /></View>
          </Pressable>
          {!removed && editable && <Pressable accessibilityRole="button" accessibilityLabel={`Not available: ${item.name}`} disabled={locked || !item.id} onPress={() => unavailable(item.id!, item.name)} className="min-h-11 items-end justify-center px-1"><Text className="text-sm font-medium text-danger">Not available</Text></Pressable>}
        </View>;
      }} />
      <View className="gap-3 border-t border-gray-100 px-5 py-4">
        {error && <Text accessibilityRole="alert" className="text-sm text-danger">{error}</Text>}
        {pending && !busy && <Pressable accessibilityRole="button" onPress={() => void write(pending!)} className="min-h-12 items-center justify-center rounded-xl bg-gray-100"><Text className="font-semibold text-primary">Retry saving</Text></Pressable>}
        {!pending && error && !busy && <Pressable accessibilityRole="button" onPress={() => void refresh()} className="min-h-11 justify-center"><Text className="font-semibold text-primary">Refresh checklist</Text></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Order ready" accessibilityState={{ disabled: locked || !progress.ready || !editable, busy }} disabled={locked || !progress.ready || !editable} onPress={() => void ready()} className="min-h-14 items-center justify-center rounded-xl" style={{ backgroundColor: colors.primary, opacity: locked || !progress.ready || !editable ? 0.4 : 1 }}>
          <Text className="text-base font-semibold text-white">{busy ? 'Saving…' : progress.ready ? 'Order ready' : `Pick remaining ${progress.total - progress.resolved} ${progress.total - progress.resolved === 1 ? 'item' : 'items'}`}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  </Modal>;
}
