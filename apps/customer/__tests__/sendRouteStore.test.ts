import { resetAccountData } from '../src/features/account-session/accountCache';
import { sendRouteReady, useSendRouteStore, validSendLocation } from '../src/features/send-route/store';
const pickup = { latitude: 13.3, longitude: 74.7, addressLabel: 'Kaup Main Road' };
const drop = { latitude: 13.4, longitude: 74.8, addressLabel: 'Udupi Market' };
beforeEach(() => useSendRouteStore.getState().clear());
it('keeps endpoints separate, rejects stale/cancelled requests and validates coordinates', () => {
  const store = useSendRouteStore.getState();
  const stale = store.begin('pickup', 1);
  const current = store.begin('drop', 1);
  expect(store.confirm(stale, pickup, 1)).toBe(false);
  expect(store.confirm(current, drop, 2)).toBe(false);
  expect(store.confirm(current, { ...drop, latitude: 91 }, 1)).toBe(false);
  expect(store.confirm(current, drop, 1)).toBe(true);
  expect(useSendRouteStore.getState().pickup).toBeUndefined();
  expect(useSendRouteStore.getState().drop).toEqual(drop);
  const cancelled = store.begin('pickup', 1);
  store.cancel(cancelled);
  expect(store.confirm(cancelled, pickup, 1)).toBe(false);
  expect(validSendLocation({ ...pickup, addressLabel: ' ' })).toBe(false);
  expect(validSendLocation({ ...pickup, longitude: NaN })).toBe(false);
});
it('requires two distinct locations, swaps them and invalidates payment when the route changes', () => {
  const store = useSendRouteStore.getState();
  expect(sendRouteReady(pickup)).toBe(false);
  expect(sendRouteReady(pickup, pickup)).toBe(false);
  store.confirm(store.begin('pickup', 1), pickup, 1);
  store.confirm(store.begin('drop', 1), drop, 1);
  store.updateDetails({pickupContact:{name:'Sender',phone:'9876543210'},dropContact:{name:'Receiver',phone:'9876543211'}});
  const revision = useSendRouteStore.getState().revision;
  expect(store.choosePayment(revision, { method: 'cod' })).toBe(true);
  store.swap();
  expect(useSendRouteStore.getState()).toMatchObject({ pickup: drop, drop: pickup, payment: undefined });
  expect(store.choosePayment(revision, { method: 'cod' })).toBe(false);
  resetAccountData();
  expect(useSendRouteStore.getState()).toMatchObject({ pickup: undefined, drop: undefined, pending: undefined, payment: undefined });
});

it('invalidates payment after editing details and clears contacts on account reset', () => {
  const store=useSendRouteStore.getState();
  store.confirm(store.begin('pickup',1),pickup,1);store.confirm(store.begin('drop',1),drop,1);
  expect(store.choosePayment(useSendRouteStore.getState().revision,{method:'card'})).toBe(false);
  store.updateDetails({pickupContact:{name:'Sender',phone:'9876543210'},dropContact:{name:'Receiver',phone:'9876543211'}});
  const revision=useSendRouteStore.getState().revision;
  expect(store.choosePayment(revision,{method:'card'})).toBe(true);
  store.updateDetails({pickupNote:'Gate 2'});
  expect(useSendRouteStore.getState().payment).toBeUndefined();
  expect(store.choosePayment(revision,{method:'card'})).toBe(false);
  resetAccountData();expect(useSendRouteStore.getState().details.pickupContact.name).toBe('');
});
