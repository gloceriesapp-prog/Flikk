import { twoLines } from '../src/screens/cart/delivery-preferences/twoLines';

it('splits each instruction title into two balanced lines', () => {
  expect(twoLines('Leave at the door')).toBe('Leave at\nthe door');
  expect(twoLines('Don’t ring the bell')).toBe('Don’t ring\nthe bell');
  expect(twoLines('Hand it to me')).toBe('Hand it\nto me');
  expect(twoLines('Call on arrival')).toBe('Call on\narrival');
});

it('keeps a single word on one line', () => {
  expect(twoLines('Call')).toBe('Call');
});
