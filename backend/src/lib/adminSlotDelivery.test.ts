import { expect, it } from 'vitest';
import { toSlotDelivery } from '@/lib/productValidation';

it('admin fish delivery type: accepts the three types, never on a bulk pre-order', () => {
  expect(toSlotDelivery({ slotDelivery: 'required' })).toEqual({ slot_delivery: 'required' });
  expect(toSlotDelivery({ slotDelivery: 'optional', preorderEnabled: true })).toEqual({ slot_delivery: 'none' });
  expect(toSlotDelivery({})).toBeUndefined();
  expect(() => toSlotDelivery({ slotDelivery: 'tomorrow' })).toThrow(/delivery type/);
});
