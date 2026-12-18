import { DocumentValidationIcon, GiftIcon, Key01Icon, Medicine02Icon, PackageIcon, PackageReceiveIcon, TShirtIcon, ShoppingBag01Icon, Store01Icon, WashingMachineIcon } from '@hugeicons/core-free-icons';

// Static copy and lists for the Send view. Booking, pricing and riders come
// later; nothing here can be ordered yet.
export const SEND_SERVICES = [
  { id: 'send', label: 'Send', icon: PackageIcon },
  { id: 'receive', label: 'Receive', icon: PackageReceiveIcon },
  { id: 'buy-for-me', label: 'Buy for me', icon: ShoppingBag01Icon },
  { id: 'shops', label: 'Local shops', icon: Store01Icon },
  { id: 'documents', label: 'Documents', icon: DocumentValidationIcon },
  { id: 'keys', label: 'Keys', icon: Key01Icon },
] as const;

export const BUY_FOR_ME_STEPS = [
  { step: 'STEP 1', title: 'Pick any shop', body: 'Your favourite bakery, tailor or medical store in town.', icon: Store01Icon },
  { step: 'STEP 2', title: 'Tell us what to buy', body: 'Type the list or send a photo of it.', icon: ShoppingBag01Icon },
  { step: 'STEP 3', title: 'We buy & bring it', body: 'Pay for the items and the ride when it arrives.', icon: PackageIcon },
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
