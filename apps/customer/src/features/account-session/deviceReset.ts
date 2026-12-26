// What leaves this device's stores when the account changes. App.tsx registers
// it once (registerAccountReset).
import { detachNotifications } from '../notifications/native';
import { useAuthStore } from '../../store/useAuthStore';
import { useCartStore } from '../../store/useCartStore';
import { useLocationStore } from '../../store/useLocationStore';
import { useWishlistStore } from '../../store/useWishlistStore';
import type { AccountResetOptions } from './accountCache';

export function resetDeviceStores({ keepGuestDraft }: AccountResetOptions): void {
  detachNotifications();
  useWishlistStore.getState().reset();
  // A guest signing in keeps their own cart and delivery pin.
  if (keepGuestDraft) return;
  useCartStore.getState().clear();
  void useLocationStore.getState().clear().catch(() => {});
}

// The saved cart carries its owner and is only restored for that owner, so it
// is written again as soon as a sign-in completes. Not when a restart restores
// the session (not hydrated yet): the cart is read after that, and writing the
// empty one first would erase it.
export function stampCartOwner(): () => void {
  return useAuthStore.subscribe((state, previous) => {
    if (previous.isHydrated && state.customerId && state.customerId !== previous.customerId) useCartStore.setState({});
  });
}
