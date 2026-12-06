import { fireEvent, render } from '@testing-library/react-native';
import { ScheduleChooser, openDates, scheduleChoiceValid, scheduleSlots } from '../src/screens/cart/components/ScheduleChooser';
import { mapApiProduct } from '../src/api/products';

// 2026-12-07 10:30 IST: today's 7–9 AM slot is gone, 12–2 PM closes at 10:00.
const now = new Date('2026-12-07T05:00:00Z');
const slots = [
  { id: '00000000-0000-4000-8000-0000000000b1', label: '7 – 9 AM', starts_minute: 420, ends_minute: 540 },
  { id: '00000000-0000-4000-8000-0000000000b2', label: '12 – 2 PM', starts_minute: 720, ends_minute: 840 },
  { id: '00000000-0000-4000-8000-0000000000b3', label: '6 – 8 PM', starts_minute: 1080, ends_minute: 1200 },
];
const required = { required: true, oneShop: true, slots };
const optional = { required: false, oneShop: true, slots };

it('offers only times at least 2 hours ahead, today first', () => {
  expect(openDates(scheduleSlots(required), now)[0]).toBe('2026-12-07');
  expect(scheduleChoiceValid(required, { date: '2026-12-07', slotId: slots[2]!.id, label: '' }, now)).toBe(true);
  expect(scheduleChoiceValid(required, { date: '2026-12-07', slotId: slots[0]!.id, label: '' }, now)).toBe(false);
  expect(scheduleChoiceValid(required, null, now)).toBe(false);
  expect(scheduleChoiceValid(optional, null, now)).toBe(true);
  expect(scheduleChoiceValid({ ...required, oneShop: false }, { date: '2026-12-08', slotId: slots[0]!.id, label: '' }, now)).toBe(false);
});

it('pre-order fish: no "Now" option, must pick a time; the pick is reported', async () => {
  const onChoose = jest.fn();
  const view = await render(<ScheduleChooser schedule={required} chosen={null} estimatedMinutes={90} onChoose={onChoose} now={now} />);
  expect(view.queryByText('Now')).toBeNull();
  expect(view.getByTestId('schedule-needed')).toBeTruthy();
  await fireEvent.press(view.getByText('6 – 8 PM'));
  expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-07', slotId: slots[2]!.id }));
});

it('"now or schedule" fish: Now is the default; Pick a time reveals the slots', async () => {
  const onChoose = jest.fn();
  const view = await render(<ScheduleChooser schedule={optional} chosen={null} estimatedMinutes={90} onChoose={onChoose} now={now} />);
  expect(view.getByText('In 90 mins')).toBeTruthy();
  expect(view.queryByText('6 – 8 PM')).toBeNull();
  await fireEvent.press(view.getByText('Pick a time'));
  expect(view.getByText('6 – 8 PM')).toBeTruthy();
});

it('pre-order fish with items from another shop explains why it cannot be booked', async () => {
  const view = await render(<ScheduleChooser schedule={{ ...required, oneShop: false }} chosen={null} estimatedMinutes={90} onChoose={jest.fn()} now={now} />);
  expect(view.getByTestId('schedule-one-shop')).toBeTruthy();
});

it('maps the product fish type from the feed', () => {
  const row = { id: 'p', name: 'Seer fish', price: 400, product_variants: [], store_id: 's' } as unknown as Parameters<typeof mapApiProduct>[0];
  expect(mapApiProduct({ ...row, slot_delivery: 'required' }).slotDelivery).toBe('required');
  expect(mapApiProduct({ ...row, slot_delivery: 'none' }).slotDelivery).toBeUndefined();
});
