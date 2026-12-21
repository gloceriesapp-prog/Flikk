import type { ApiAddress } from '../../api/addresses';
import type { SendContact } from './details';
import { useSendRouteStore, type SendSelection } from './store';

export function sendSelectionCurrent(selection: SendSelection, epoch: number): boolean {
  const pending = useSendRouteStore.getState().pending;
  return epoch === selection.epoch && pending?.requestId === selection.requestId
    && pending.field === selection.field && pending.epoch === epoch;
}

export function savedSendContact(address: ApiAddress): SendContact | null {
  const name = address.recipient_name?.trim();
  let phone = address.recipient_phone?.replace(/\D/g, '') ?? '';
  if (phone.length === 12 && phone.startsWith('91')) phone = phone.slice(2);
  return name && /^[6-9]\d{9}$/.test(phone) ? { name, phone } : null;
}
