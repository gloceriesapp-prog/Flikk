import { validCustomerEmail, validCustomerName } from '../src/features/customer-onboarding/validation';

it('accepts real names including local scripts and rejects blank or malformed names', () => {
  for (const name of ['Asha Rao', 'ಶಶಿಕಲಾ', '  Li  ', "D’Souza"]) expect(validCustomerName(name)).toBe(true);
  for (const name of ['', ' ', 'a'.repeat(101), 'A\nB']) expect(validCustomerName(name)).toBe(false);
});
it('makes email optional and validates it when provided',()=>{
 for(const email of ['', ' ', 'asha@example.com', ' asha@example.com ']) expect(validCustomerEmail(email)).toBe(true);
 for(const email of ['invalid','a@','@example.com','a b@example.com','a'.repeat(255)+'@example.com']) expect(validCustomerEmail(email)).toBe(false);
});
