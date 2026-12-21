import { Calendar03Icon, GiftIcon, Leaf01Icon, PackageIcon, RepeatIcon, UserGroupIcon } from '@hugeicons/core-free-icons';

// Static copy for the pre-order page. Items and booking are added later.
export const SCHEDULE_OCCASIONS = [
  { id: 'festival', title: 'Festivals & pooja', body: 'Flowers, fruits and sweets for the big day.', icon: Leaf01Icon, tint: ['#FFF1D9', '#FFD28A'] as const },
  { id: 'functions', title: 'Functions & bulk', body: 'Rice, oil and vegetables in big quantities.', icon: UserGroupIcon, tint: ['#E3F2F4', '#B8DFE5'] as const },
  { id: 'weekly', title: 'Weekly basics', body: 'Milk, eggs and greens on the same day each week.', icon: RepeatIcon, tint: ['#E8F6EC', '#C3E7CC'] as const },
  { id: 'gifts', title: 'Gifts & hampers', body: 'Packed and delivered on the date you pick.', icon: GiftIcon, tint: ['#F6ECFA', '#E0C9F0'] as const },
] as const;

export const SCHEDULE_STEPS = [
  { title: 'Pick your day & slot', body: 'Any day in the next week.', icon: Calendar03Icon },
  { title: 'Add what you need', body: 'Shops get time to keep it ready.', icon: PackageIcon },
  { title: 'Delivered on time', body: 'Fresh, at the slot you chose.', icon: RepeatIcon },
] as const;
