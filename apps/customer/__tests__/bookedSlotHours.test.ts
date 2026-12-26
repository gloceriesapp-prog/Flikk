import { blocksPayment, DEFAULT_ORDERING_HOURS } from '../src/utils/operatingHours';

const at = (ist: string) => Date.parse(`2026-12-26T${ist}:00+05:30`);

it('blocks an order for now outside opening hours', () => {
  expect(blocksPayment(DEFAULT_ORDERING_HOURS, false, at('23:30'))).toBe(true);
  expect(blocksPayment(DEFAULT_ORDERING_HOURS, false, at('12:00'))).toBe(false);
});

it('lets a booked delivery slot be paid for while closed', () => {
  expect(blocksPayment(DEFAULT_ORDERING_HOURS, true, at('23:30'))).toBe(false);
});
