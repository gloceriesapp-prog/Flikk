import {
  cardNumberError, cvvError, cvvLength, detectNetwork, expiryError, formatCardNumber, formatExpiry,
  isCardValid, maxNumberLength, nameError, normalizeName, passesLuhn,
} from '../src/payments/card/cardValidation';

// Razorpay test cards (razorpay.com/docs/payments/payments/test-card-details).
const VISA = '4100 2800 0000 1007';
const MASTERCARD = '5555 5100 0008 1006';
const RUPAY = '6527 6589 0000 1005';
const AMEX = '3402 560004 01007';
const now = new Date(2026, 11, 21); // 21 Dec 2026

describe('card number', () => {
  it('detects networks from the IIN prefix', () => {
    expect(detectNetwork(VISA)).toBe('visa');
    expect(detectNetwork(MASTERCARD)).toBe('mastercard');
    expect(detectNetwork('2221000000000009')).toBe('mastercard');
    expect(detectNetwork(RUPAY)).toBe('rupay');
    expect(detectNetwork('6080')).toBe('rupay');
    expect(detectNetwork(AMEX)).toBe('amex');
    expect(detectNetwork('3608')).toBe('diners');
    expect(detectNetwork('5018')).toBe('maestro');
    expect(detectNetwork('9')).toBeNull();
  });
  it('accepts the documented test cards, spaced or pasted plain', () => {
    for (const card of [VISA, MASTERCARD, RUPAY, VISA.replace(/ /g, ''), ` ${RUPAY} `]) expect(cardNumberError(card)).toBeNull();
  });
  it('rejects Luhn failures, wrong lengths and empty input', () => {
    expect(cardNumberError('4100 2800 0000 1008')).toBe('Check your card number');
    expect(cardNumberError('4100 2800 0000 100')).toBe('Check your card number');
    expect(cardNumberError('')).toBe('Enter your card number');
    expect(passesLuhn('abc')).toBe(false);
  });
  it('blocks networks not enabled on our account (Amex) with a clear message', () => {
    expect(cardNumberError(AMEX)).toMatch(/American Express cards aren’t accepted yet/);
  });
  it('formats as the customer types: 4-4-4-4, Amex 4-6-5', () => {
    expect(formatCardNumber('41002800000010')).toBe('4100 2800 0000 10');
    expect(formatCardNumber('340256000401007')).toBe('3402 560004 01007');
    expect(formatCardNumber('4100-2800-0000-1007-9999')).toBe('4100 2800 0000 1007 999');
    expect(maxNumberLength('34')).toBe(15);
    expect(maxNumberLength('4')).toBe(19);
  });
});

describe('expiry', () => {
  it('inserts the slash and pads a single-digit month', () => {
    expect(formatExpiry('1')).toBe('1');
    expect(formatExpiry('12')).toBe('12/');
    expect(formatExpiry('1228')).toBe('12/28');
    expect(formatExpiry('5')).toBe('05/');
    expect(formatExpiry('12', '12/')).toBe('1');
  });
  it('rejects bad months, past dates and far-future dates; this month is still valid', () => {
    expect(expiryError('13/28', now)).toBe('Enter a valid expiry (MM/YY)');
    expect(expiryError('00/28', now)).toBe('Enter a valid expiry (MM/YY)');
    expect(expiryError('11/26', now)).toBe('This card has expired');
    expect(expiryError('12/26', now)).toBeNull();
    expect(expiryError('01/27', now)).toBeNull(); // year rollover
    expect(expiryError('12/46', now)).toBeNull();
    expect(expiryError('01/47', now)).toBe('Check the expiry date');
    expect(expiryError('', now)).toBe('Enter the expiry date');
  });
});

describe('cvv and name', () => {
  it('needs the network’s exact CVV length', () => {
    expect(cvvLength('amex')).toBe(4);
    expect(cvvError('123', 'visa')).toBeNull();
    expect(cvvError('12', 'visa')).toBe('CVV is 3 digits');
    expect(cvvError('123', 'amex')).toBe('CVV is 4 digits');
    expect(cvvError('', 'visa')).toBe('Enter the CVV');
  });
  it('allows letters, spaces, dots and apostrophes, 2–26 characters', () => {
    expect(nameError("R. D'Souza")).toBeNull();
    expect(nameError('A')).toBe('Use 2–26 letters as printed on the card');
    expect(normalizeName('Nishal 9 P@ojary')).toBe('Nishal Pojary');
    expect(normalizeName('x'.repeat(40))).toHaveLength(26);
  });
  it('is valid only when every field is', () => {
    expect(isCardValid({ number: VISA, expiry: '12/28', cvv: '123', name: 'Test User' }, now)).toBe(true);
    expect(isCardValid({ number: VISA, expiry: '12/28', cvv: '12', name: 'Test User' }, now)).toBe(false);
  });
});
