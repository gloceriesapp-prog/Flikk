import { fireEvent, render } from '@testing-library/react-native';
import { ScheduleChooser, scheduleChoiceValid } from '../src/screens/cart/components/ScheduleChooser';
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

it('a scheduled time must be tomorrow: never today or later days', () => {
  expect(scheduleChoiceValid(required, { date: '2026-12-08', slotId: slots[0]!.id, label: '' }, now)).toBe(true);
  expect(scheduleChoiceValid(required, { date: '2026-12-07', slotId: slots[2]!.id, label: '' }, now)).toBe(false);
  expect(scheduleChoiceValid(required, { date: '2026-12-09', slotId: slots[2]!.id, label: '' }, now)).toBe(false);
  expect(scheduleChoiceValid(required, { date: '2026-12-08', slotId: 'not-offered', label: '' }, now)).toBe(false);
  expect(scheduleChoiceValid(required, null, now)).toBe(false);
  expect(scheduleChoiceValid(optional, null, now)).toBe(true);
  expect(scheduleChoiceValid({ ...required, oneShop: false }, { date: '2026-12-08', slotId: slots[0]!.id, label: '' }, now)).toBe(false);
});

it('pre-order fish: Now shows but is greyed, a time must be picked; the pick is reported', async () => {
  const onChoose = jest.fn();
  const view = await render(<ScheduleChooser schedule={required} chosen={null} estimatedMinutes={90} onChoose={onChoose} now={now} />);
  expect(view.getByRole('radio', { name: 'Now, 90 MINS' }).props.accessibilityState).toEqual(expect.objectContaining({ selected: false, disabled: true }));
  expect(view.getByRole('radio', { name: 'Schedule, TMRW' }).props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
  expect(view.getByTestId('schedule-note')).toBeTruthy();
  await fireEvent.press(view.getByText('Now'));
  expect(onChoose).not.toHaveBeenCalled();
  expect(view.getByTestId('schedule-needed')).toBeTruthy();
  expect(view.queryByText('today')).toBeNull();
  await fireEvent.press(view.getByText('6 – 8 PM'));
  expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-08', slotId: slots[2]!.id }));
});

it('"now or schedule" fish: Now is the default; Schedule reveals the slots', async () => {
  const onChoose = jest.fn();
  const view = await render(<ScheduleChooser schedule={optional} chosen={null} estimatedMinutes={90} onChoose={onChoose} now={now} />);
  expect(view.getByText('90 MINS')).toBeTruthy();
  expect(view.getByRole('radio', { name: 'Now, 90 MINS' }).props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
  expect(view.queryByText('6 – 8 PM')).toBeNull();
  expect(view.getByRole('radio', { name: 'Schedule, TMRW' })).toBeTruthy();
  await fireEvent.press(view.getByText('Schedule'));
  expect(view.getByText('6 – 8 PM')).toBeTruthy();
  expect(view.getByText(/^Tomorrow, 8 dec/)).toBeTruthy();
});

it('a picked slot shows on the Schedule side; Now clears it', async () => {
  const onChoose = jest.fn();
  const view = await render(<ScheduleChooser schedule={optional} chosen={{ date: '2026-12-08', slotId: slots[1]!.id, label: 'Tomorrow · 12 – 2 PM' }}
    estimatedMinutes={90} onChoose={onChoose} now={now} />);
  expect(view.getByRole('radio', { name: 'Schedule, 12 – 2 PM' }).props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
  await fireEvent.press(view.getByText('Now'));
  expect(onChoose).toHaveBeenCalledWith(null);
});

it('a cart from several shops shows the switch with Schedule greyed', async () => {
  const onChoose = jest.fn();
  const view = await render(<ScheduleChooser schedule={{ ...optional, oneShop: false }} chosen={null} estimatedMinutes={30} onChoose={onChoose} now={now} />);
  expect(view.getByRole('radio', { name: 'Now, 30 MINS' }).props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
  expect(view.getByRole('radio', { name: 'Schedule, TMRW' }).props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
  await fireEvent.press(view.getByText('Schedule'));
  expect(view.queryByTestId('schedule-slots')).toBeNull();
  expect(view.getByText('Scheduling works when all items are from one shop.')).toBeTruthy();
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

it('pre-order fish book tomorrow with the hourly fish slots', async () => {
  const hourly = [9, 10, 11, 12, 13, 14, 15, 16, 17].map((h, i) => ({ id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, '0')}`, label: `${h}:00`, starts_minute: h * 60, ends_minute: h * 60 + 60 }));
  const fish = { required: true, leadDays: 1, oneShop: true, slots: hourly };
  expect(scheduleChoiceValid(fish, { date: '2026-12-07', slotId: hourly[8]!.id, label: '' }, now)).toBe(false);
  expect(scheduleChoiceValid(fish, { date: '2026-12-08', slotId: hourly[0]!.id, label: '' }, now)).toBe(true);
  const onChoose = jest.fn();
  const view = await render(<ScheduleChooser schedule={fish} chosen={null} estimatedMinutes={90} onChoose={onChoose} now={now} />);
  expect(view.queryByText('today')).toBeNull();
  for (const h of [9, 13, 17]) expect(view.getByText(`${h}:00`)).toBeTruthy();
  await fireEvent.press(view.getByText('9:00'));
  expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-08', slotId: hourly[0]!.id }));
});

it('labels pre-order fish "Tomorrow morning"', () => {
  const { slotDeliveryLabel } = jest.requireActual('../src/components/SlotDeliveryTag');
  expect(slotDeliveryLabel()).toBe('Tomorrow morning');
});

it('shop closed now: Now is greyed, tomorrow\'s slots show and a time is needed', async () => {
  const onChoose = jest.fn();
  const view = await render(<ScheduleChooser schedule={optional} chosen={null} estimatedMinutes={30} onChoose={onChoose} nowClosed now={now} />);
  expect(view.getByRole('radio', { name: 'Now, 30 MINS' }).props.accessibilityState).toEqual(expect.objectContaining({ disabled: true, selected: false }));
  expect(view.getByText('The shop is closed now. Schedule your delivery for tomorrow.')).toBeTruthy();
  expect(view.getByTestId('schedule-slots')).toBeTruthy();
  expect(view.getByTestId('schedule-needed')).toBeTruthy();
  await fireEvent.press(view.getByText('12 – 2 PM'));
  expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ date: '2026-12-08', slotId: slots[1]!.id }));
});
