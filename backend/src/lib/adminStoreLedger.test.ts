import { expect, it } from 'vitest';
import { formatPaise, imageExtension, ledgerErrorMessage, rupeesToPaise } from '@/lib/storeLedger';

it('parses rupees to paise from the decimal string, never through a float', () => {
  expect(rupeesToPaise('474.31')).toBe(47431);
  expect(rupeesToPaise('1.005')).toBeNull();
  expect(rupeesToPaise('0.1')).toBe(10);
  expect(rupeesToPaise(' 2000 ')).toBe(200000);
  expect(rupeesToPaise('-5.5')).toBe(-550);
  for (const bad of ['', 'abc', '1e3', '12,000', '99999999', null, undefined]) expect(rupeesToPaise(bad)).toBeNull();
});

it('formats paise for display', () => {
  expect(formatPaise(47431)).toBe('₹474.31');
  expect(formatPaise(-47435)).toBe('−₹474.35');
  expect(formatPaise(200000)).toBe('₹2,000');
});

it('trusts the file bytes, not the name, for screenshots', () => {
  expect(imageExtension(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]))).toBe('jpg');
  expect(imageExtension(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('png');
  expect(imageExtension(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('webp');
  expect(imageExtension(new TextEncoder().encode('%PDF-1.7 hello'))).toBeNull();
  expect(imageExtension(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull();
});

it('explains database refusals in plain words', () => {
  expect(ledgerErrorMessage({ message: 'AMOUNT_ABOVE_PAYABLE' })).toMatch(/more than this store can be paid/);
  expect(ledgerErrorMessage({ message: 'UTR_ALREADY_USED' })).toMatch(/already recorded/);
  expect(ledgerErrorMessage({ message: 'something else' })).toBeNull();
});
