import { SunriseIcon, Sun03Icon, SunsetIcon } from '@hugeicons/core-free-icons';

// Days and delivery windows offered on the pre-order page. Display only for
// now: which days and slots are really bookable comes with the booking logic.
export const SCHEDULE_DAYS_AHEAD = 7;
export const DELIVERY_SLOTS = [
  { id: 'morning', label: 'Morning', window: '7 – 10 AM', icon: SunriseIcon, tint: ['#FFF4DE', '#FFE0A8'] as const },
  { id: 'afternoon', label: 'Afternoon', window: '12 – 3 PM', icon: Sun03Icon, tint: ['#E8F6F1', '#C8EBDD'] as const },
  { id: 'evening', label: 'Evening', window: '5 – 8 PM', icon: SunsetIcon, tint: ['#F1EBFA', '#DCCFF3'] as const },
] as const;
export type SlotId = (typeof DELIVERY_SLOTS)[number]['id'];

export interface ScheduleDay { key: string; weekday: string; day: number; month: string; label: string }

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// The next days starting tomorrow (pre-orders are never for right now).
export function scheduleDays(from: Date, count = SCHEDULE_DAYS_AHEAD): ScheduleDay[] {
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i + 1);
    const weekday = WEEKDAYS[date.getDay()]!;
    return { key: `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`, weekday, day: date.getDate(), month: MONTHS[date.getMonth()]!, label: i === 0 ? 'Tomorrow' : weekday };
  });
}
