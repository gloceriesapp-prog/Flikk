// On-device card checks for the Add card screen. These only catch typos and
// impossible cards. Whether a card is real, active and funded is decided by
// the bank through Razorpay (3-D Secure / OTP, then authorisation); nothing
// here, and nothing on our servers, tries to "verify" a card.
//
// Pure functions: no logging, no storage, no network. Card values exist only
// in the Add card screen's local state and are passed straight to the native
// Razorpay SDK (cardPayment.ts).

export type CardNetwork = 'visa' | 'mastercard' | 'rupay' | 'amex' | 'diners' | 'maestro';

// What our Razorpay account accepts today (dashboard → Payment methods →
// Cards, 2026-12-21: Visa, Mastercard and RuPay activated; Amex not).
// Domestic only: international cards are not enabled.
export const ACCEPTED_NETWORKS: readonly CardNetwork[] = ['visa', 'mastercard', 'rupay'];

export const NETWORK_LABEL: Record<CardNetwork, string> = {
  visa: 'Visa', mastercard: 'Mastercard', rupay: 'RuPay', amex: 'American Express', diners: 'Diners Club', maestro: 'Maestro',
};

interface NetworkRule { network: CardNetwork; prefixes: (string | [number, number])[]; lengths: number[]; cvv: number; groups: number[] }

// Standard IIN prefixes, most specific first: RuPay shares the 6x and 35x
// space with Maestro/JCB, so it is matched before them. The native SDK's
// getCardsNetwork is not used here: it needs the number on a native bridge
// call for every keystroke, and Razorpay re-checks the card anyway.
const RULES: NetworkRule[] = [
  { network: 'amex', prefixes: ['34', '37'], lengths: [15], cvv: 4, groups: [4, 6, 5] },
  { network: 'diners', prefixes: [[300, 305], '36', '38', '39'], lengths: [14, 16, 19], cvv: 3, groups: [4, 6, 4] },
  { network: 'rupay', prefixes: ['508', '353', '356', '60', '65', '81', '82'], lengths: [16], cvv: 3, groups: [4, 4, 4, 4] },
  { network: 'mastercard', prefixes: [[51, 55], [2221, 2720]], lengths: [16], cvv: 3, groups: [4, 4, 4, 4] },
  { network: 'visa', prefixes: ['4'], lengths: [13, 16, 19], cvv: 3, groups: [4, 4, 4, 4, 3] },
  { network: 'maestro', prefixes: ['50', [56, 58], '6'], lengths: [12, 13, 14, 15, 16, 17, 18, 19], cvv: 3, groups: [4, 4, 4, 4, 3] },
];

export const digitsOnly = (value: string) => value.replace(/\D/g, '');

function matches(digits: string, prefix: string | [number, number]): boolean {
  if (typeof prefix === 'string') return digits.startsWith(prefix);
  const width = String(prefix[0]).length;
  if (digits.length < width) return false;
  const head = Number(digits.slice(0, width));
  return head >= prefix[0] && head <= prefix[1];
}

function rule(digits: string): NetworkRule | undefined {
  return RULES.find(r => r.prefixes.some(p => matches(digits, p)));
}

export function detectNetwork(number: string): CardNetwork | null {
  return rule(digitsOnly(number))?.network ?? null;
}

export function passesLuhn(digits: string): boolean {
  if (!/^\d+$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

export function maxNumberLength(number: string): number {
  return Math.max(...(rule(digitsOnly(number))?.lengths ?? [19]));
}

export function cvvLength(network: CardNetwork | null): number {
  return RULES.find(r => r.network === network)?.cvv ?? 3;
}

// Display form while typing: 4-4-4-4, Amex 4-6-5, Diners-14 4-6-4.
export function formatCardNumber(value: string): string {
  const digits = digitsOnly(value).slice(0, 19);
  const groups = rule(digits)?.groups ?? [4, 4, 4, 4, 3];
  const parts: string[] = [];
  let at = 0;
  for (const size of groups) {
    if (at >= digits.length) break;
    parts.push(digits.slice(at, at + size));
    at += size;
  }
  if (at < digits.length) parts.push(digits.slice(at));
  return parts.join(' ');
}

export function cardNumberError(value: string): string | null {
  const digits = digitsOnly(value);
  if (!digits) return 'Enter your card number';
  const found = rule(digits);
  if (digits.length < 12 || digits.length > 19 || (found && !found.lengths.includes(digits.length)) || !passesLuhn(digits)) {
    return 'Check your card number';
  }
  if (!found || !ACCEPTED_NETWORKS.includes(found.network)) {
    return found ? `${NETWORK_LABEL[found.network]} cards aren’t accepted yet. Use Visa, Mastercard or RuPay.` : 'We accept Visa, Mastercard and RuPay cards';
  }
  return null;
}

// "MM/YY" while typing: the slash appears after the month.
export function formatExpiry(value: string, previous = ''): string {
  let digits = digitsOnly(value).slice(0, 4);
  // A single first digit 2–9 can only be a month like 02–09.
  if (digits.length === 1 && Number(digits) > 1) digits = `0${digits}`;
  // Deleting the slash deletes the month's last digit with it.
  if (previous.endsWith('/') && value.length < previous.length) return digits.slice(0, 1);
  return digits.length >= 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function parseExpiry(value: string): { month: number; year: number } | null {
  const match = /^(\d{2})\/(\d{2})$/.exec(value.trim());
  if (!match) return null;
  return { month: Number(match[1]), year: 2000 + Number(match[2]) };
}

export function expiryError(value: string, now = new Date()): string | null {
  if (!value.trim()) return 'Enter the expiry date';
  const parsed = parseExpiry(value);
  if (!parsed || parsed.month < 1 || parsed.month > 12) return 'Enter a valid expiry (MM/YY)';
  const thisMonth = now.getFullYear() * 12 + now.getMonth();
  const cardMonth = parsed.year * 12 + (parsed.month - 1);
  // Valid through the last day of the printed month.
  if (cardMonth < thisMonth) return 'This card has expired';
  if (cardMonth > thisMonth + 20 * 12) return 'Check the expiry date';
  return null;
}

export function cvvError(value: string, network: CardNetwork | null): string | null {
  const length = cvvLength(network);
  if (!value) return 'Enter the CVV';
  return new RegExp(`^\\d{${length}}$`).test(value) ? null : `CVV is ${length} digits`;
}

export function normalizeName(value: string): string {
  return value.replace(/[^A-Za-z .']/g, '').replace(/\s{2,}/g, ' ').slice(0, 26);
}

export function nameError(value: string): string | null {
  const name = value.trim();
  if (!name) return 'Enter the name on the card';
  return /^[A-Za-z][A-Za-z .']{1,25}$/.test(name) ? null : 'Use 2–26 letters as printed on the card';
}

export interface CardFields { number: string; expiry: string; cvv: string; name: string }

export function cardErrors(fields: CardFields, now = new Date()) {
  const network = detectNetwork(fields.number);
  return {
    number: cardNumberError(fields.number),
    expiry: expiryError(fields.expiry, now),
    cvv: cvvError(fields.cvv, network),
    name: nameError(fields.name),
  };
}

export function isCardValid(fields: CardFields, now = new Date()): boolean {
  return Object.values(cardErrors(fields, now)).every(error => error === null);
}
