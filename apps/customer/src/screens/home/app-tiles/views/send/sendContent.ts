import { GiftIcon, Medicine02Icon, PackageIcon, TShirtIcon, DocumentValidationIcon, PackageReceiveIcon, WashingMachineIcon } from '@hugeicons/core-free-icons';

// Static copy and lists for the Send view. Booking, pricing and riders come
// later; nothing here can be ordered yet.
export const SEND_SERVICES = [
  { id: 'documents', label: 'Documents', file: 'parcel-box', itemType: 'Documents' },
  { id: 'food', label: 'Food', file: 'food', itemType: 'Food' },
  { id: 'forgotten', label: 'Keys', file: 'keys', itemType: 'Keys' },
  { id: 'gifts', label: 'Gifts', file: 'gifts', itemType: 'Gifts' },
] as const;

export const PARCEL_PREPARATION_STEPS = [
  { step: 'STEP 1', title: 'Pack it securely', body: 'Use a sturdy box or bag. Cushion the contents and seal every opening.', icon: PackageIcon, tint: '#FFF5DE' },
  { step: 'STEP 2', title: 'Label it clearly', body: 'Add the recipient’s name and phone number. Remove old delivery labels.', icon: DocumentValidationIcon, tint: '#F2F3F5' },
  { step: 'STEP 3', title: 'Keep it ready', body: 'Keep your parcel handy and share pickup instructions for an easy handover.', icon: PackageReceiveIcon, tint: '#FFF0F4' },
] as const;

// Everyday things people in Udupi send across town.
export const SEND_IDEAS = [
  'Tiffin from home', 'Forgotten keys', 'Medicines', 'Documents', 'Gift for amma',
  'Tailor pick-up', 'Bakery cake', 'Phone charger', 'Temple prasada', 'Spare clothes',
] as const;

export const SEND_PROMOS = [
  { id: 'laundry', title: 'Clothes to the laundry?', body: 'We pick up and drop back, ironed and folded.', icon: WashingMachineIcon, tint: ['#FFF1B8', '#FFD60A'] as const },
  { id: 'tailor', title: 'Blouse ready at the tailor?', body: 'We collect it the moment it is stitched.', icon: TShirtIcon, tint: ['#FFE9C7', '#FFC163'] as const },
  { id: 'gifts', title: 'Surprise someone today', body: 'Send a gift across Udupi in under an hour.', icon: GiftIcon, tint: ['#FFF3D6', '#FFD98A'] as const },
  { id: 'pharmacy', title: 'Medicines for parents?', body: 'From your pharmacy to their door.', icon: Medicine02Icon, tint: ['#FFF8DC', '#F5E07A'] as const },
] as const;
