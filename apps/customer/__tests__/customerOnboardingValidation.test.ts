import { customerAge, validCustomerName } from '../src/features/customer-onboarding/validation';

it('accepts real names including local scripts and rejects blank or malformed names', () => {
  for (const name of ['Asha Rao', 'ಶಶಿಕಲಾ', '  Li  ', "D’Souza"]) expect(validCustomerName(name)).toBe(true);
  for (const name of ['', ' ', 'a'.repeat(101), 'A\nB']) expect(validCustomerName(name)).toBe(false);
});
it('accepts whole ages only and does not silently turn malformed input into another age', () => {
  expect(customerAge('25')).toBe(25);
  expect(customerAge('120')).toBe(120);
  for (const age of ['', '0', '121', '-1', '2.5', '2e1', '25 years']) expect(customerAge(age)).toBeNull();
});
