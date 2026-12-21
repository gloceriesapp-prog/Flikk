import { create } from 'zustand';
import type { SlotId } from './scheduleSlots';

// The day and slot picked on the pre-order page. The header shows it; the
// booking flow will read it when items are added.
export const useScheduleStore = create<{ dayIndex: number; slot: SlotId; pickDay: (index: number) => void; pickSlot: (slot: SlotId) => void }>(set => ({
  dayIndex: 0,
  slot: 'morning',
  pickDay: dayIndex => set({ dayIndex }),
  pickSlot: slot => set({ slot }),
}));
