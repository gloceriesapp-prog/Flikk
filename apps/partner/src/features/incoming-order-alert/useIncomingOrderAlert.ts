// Queue visibility and actions follow server confirmation, never a local timeout.
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';
import { markOutOfStock, STOCK_MARK_FAILED } from '../../api/catalog';
import { useOrdersStore } from '../../store/useOrdersStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useStoreProfileStore } from '../../store/useStoreProfileStore';
import { playOrderAlertSound, stopOrderAlertSound } from './playOrderAlertSound';
import { orderResponseTiming, pendingIncomingOrders } from './orderResponseTiming';
import { useIncomingOrderPanel } from './useIncomingOrderPanel';

export function useIncomingOrderAlert() {
  const orders = useOrdersStore(state => state.orders);
  const acknowledged = useOrdersStore(state => state.acknowledgedOrderIds);
  const epoch = useAuthStore(state => state.sessionEpoch);
  const open = useIncomingOrderPanel(state => state.open);
  const setOpen = useIncomingOrderPanel(state => state.setOpen);
  const [now, setNow] = useState(Date.now);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const lock = useRef(false);
  const pending = pendingIncomingOrders(orders, acknowledged);

  useEffect(() => {
    const consumed = new Set<string>();
    setOpen(false);
    const tick = () => {
      if (AppState.currentState !== 'active') return;
      const at = Date.now();
      setNow(at);
      const state = useOrdersStore.getState();
      const waiting = pendingIncomingOrders(state.orders, state.acknowledgedOrderIds);
      const store = useStoreProfileStore.getState().profile;
      let ring = false;
      const waitingIds = new Set(waiting.map(order => order.id));
      for (const key of consumed) if (!waitingIds.has(key.split(':')[0])) consumed.delete(key);
      for (const order of waiting) {
        if (order.scheduled && (!store.isOpen || store.adminSuspended)) continue;
        const timing = orderResponseTiming(order, at);
        if (!timing || timing.expired) continue;
        // Discovery can be later than server visibility (poll/reconnect/network).
        // Arrival is independent from the narrowly timed reminder checkpoints.
        const arrival = `${order.id}:0`;
        if ((state.newlyArrivedOrderIds.has(order.id) || order.scheduled) && !consumed.has(arrival)) {
          consumed.add(arrival); ring = true;
        }
        for (const cue of timing.cues) {
          if (!consumed.has(cue)) { consumed.add(cue); ring = true; }
        }
      }
      if (ring && !lock.current) void playOrderAlertSound().catch(() => {});
      if (!waiting.length) { stopOrderAlertSound(); setOpen(false); }
    };
    const initial = setTimeout(tick, 0);
    const timer = setInterval(tick, 500);
    const listener = AppState.addEventListener('change', state => {
      stopOrderAlertSound();
      if (state === 'active') tick();
    });
    return () => { clearTimeout(initial); clearInterval(timer); listener.remove(); stopOrderAlertSound(); setOpen(false); };
  }, [epoch, setOpen]);

  useEffect(() => { if (open) stopOrderAlertSound(); }, [open]);

  async function act(id: string, operation: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    const actionEpoch = useAuthStore.getState().sessionEpoch;
    setBusyId(id); setError(null); stopOrderAlertSound();
    try {
      await operation();
      if (actionEpoch !== useAuthStore.getState().sessionEpoch) return;
      useOrdersStore.getState().clearNewlyArrived(id);
    } catch (cause) {
      if (actionEpoch === useAuthStore.getState().sessionEpoch) {
        setError({ id, message: cause instanceof Error ? cause.message : 'Could not update this order. Please retry.' });
        void useOrdersStore.getState().loadOrders().catch(() => {});
      }
    } finally {
      lock.current = false;
      if (actionEpoch === useAuthStore.getState().sessionEpoch) setBusyId(null);
    }
  }
  const onAccept = (id: string) => act(id, () => useOrdersStore.getState().acknowledgeOrder(id));
  const onDecline = (id: string, reason: string, products: string[]) => act(id, async () => {
    const actionEpoch = useAuthStore.getState().sessionEpoch;
    await useOrdersStore.getState().rejectOrder(id, reason);
    if (actionEpoch !== useAuthStore.getState().sessionEpoch) return;
    const updated = await markOutOfStock(products);
    if (actionEpoch === useAuthStore.getState().sessionEpoch && !updated) Alert.alert('Update Inventory', STOCK_MARK_FAILED);
  });
  return { pending, now, open, busyId, error, onAccept, onDecline };
}
