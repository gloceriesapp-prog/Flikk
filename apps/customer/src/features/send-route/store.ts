import { detailsError, emptySendDetails, type SendContact, type SendDetails } from './details';
import { create } from 'zustand';
import { registerAccountReset } from '../account-session/accountCache';
import type { PaymentMethod, WalletSelection } from '../../payments/paymentMethod';
import type { NetbankingBank } from '../../api/payments';

export type SendEndpoint = 'pickup' | 'drop';
export interface SendLocation { latitude: number; longitude: number; addressLabel: string; city?: string; addressId?: string; mapAddress?: string }
export interface SendSelection { field: SendEndpoint; requestId: number; epoch: number; returnTo?: 'SendDeliveryDetails' }
export interface SendPaymentSelection { method: PaymentMethod; bank?: NetbankingBank; wallet?: WalletSelection }
export function validSendLocation(value?: SendLocation): value is SendLocation {
  return !!value && !!value.addressLabel.trim() && Number.isFinite(value.latitude) && Math.abs(value.latitude) <= 90
    && Number.isFinite(value.longitude) && Math.abs(value.longitude) <= 180;
}
export function sendRouteReady(pickup?: SendLocation, drop?: SendLocation) {
  return validSendLocation(pickup) && validSendLocation(drop) && !(pickup.latitude === drop.latitude && pickup.longitude === drop.longitude
    && pickup.addressLabel.trim().toLowerCase() === drop.addressLabel.trim().toLowerCase());
}
interface State {
  pickup?: SendLocation; drop?: SendLocation; pending?: SendSelection; payment?: SendPaymentSelection; revision: number; details: SendDetails;
  updateDetails: (patch: Partial<SendDetails>) => void;
  begin: (field: SendEndpoint, epoch: number, returnTo?: 'SendDeliveryDetails') => SendSelection;
  confirm: (selection: SendSelection, location: SendLocation, epoch: number, contact?: SendContact, note?: string) => boolean;
  cancel: (selection: SendSelection) => void;
  swap: () => void;
  choosePayment: (revision: number, payment: SendPaymentSelection) => boolean;
  clear: () => void;
}
let nextRequest = 0;
export const useSendRouteStore = create<State>((set, get) => ({
  revision: 0, details: emptySendDetails(),
  updateDetails: patch => set(current => ({ details: { ...current.details, ...patch }, payment: undefined, revision: current.revision + 1 })),
  begin: (field, epoch, returnTo) => {
    const pending = { field, epoch, requestId: ++nextRequest, ...(returnTo ? { returnTo } : {}) };
    set({ pending });
    return pending;
  },
  confirm: (selection, location, epoch, contact, note) => {
    const current = get();
    if (!validSendLocation(location) || epoch !== selection.epoch || current.pending?.requestId !== selection.requestId
      || current.pending.field !== selection.field || current.pending.epoch !== epoch) return false;
    set({ [selection.field]: { ...location, addressLabel: location.addressLabel.trim() }, details: { ...current.details, ...(contact ? { [selection.field === 'pickup' ? 'pickupContact' : 'dropContact']: contact } : {}), ...(note !== undefined ? { [selection.field === 'pickup' ? 'pickupNote' : 'dropNote']: note } : {}) }, pending: undefined, payment: undefined, revision: current.revision + 1 });
    return true;
  },
  cancel: selection => {
    if (get().pending?.requestId === selection.requestId) set({ pending: undefined });
  },
  swap: () => {
    const current = get();
    if (!current.pickup || !current.drop) return;
    set({ pickup: current.drop, drop: current.pickup, details: { ...current.details, pickupContact: current.details.dropContact, dropContact: current.details.pickupContact, pickupNote: current.details.dropNote, dropNote: current.details.pickupNote }, pending: undefined, payment: undefined, revision: current.revision + 1 });
  },
  choosePayment: (revision, payment) => {
    const current = get();
    if (current.revision !== revision || !sendRouteReady(current.pickup, current.drop) || detailsError(current.details)) return false;
    set({ payment }); return true;
  },
  clear: () => set(current => ({ pickup: undefined, drop: undefined, pending: undefined, payment: undefined, details: emptySendDetails(), revision: current.revision + 1 })),
}));
// Never persist parcel addresses or payment contact details across accounts.
registerAccountReset(() => useSendRouteStore.getState().clear());
