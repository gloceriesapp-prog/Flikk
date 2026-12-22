// Store ledger helpers for the admin Store payouts page (backend migration
// 20261205100000_store_money_ledger.sql). The database owns every rule:
// payable balance, unique UTR, screenshot path, idempotency. These helpers
// only parse input and turn its refusals into sentences.

export const PROOF_BUCKET = 'payout-proofs';
export const PROOF_MAX_BYTES = 5 * 1024 * 1024;
export const PAYOUT_MODES = ['upi', 'neft', 'imps', 'bank_transfer'] as const;
export type PayoutMode = (typeof PAYOUT_MODES)[number];

// "1234", "1234.5", "1234.50" -> paise. No floats: the decimal string is split.
export function rupeesToPaise(value: unknown): number | null {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : '';
  const match = /^(-)?(\d{1,7})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const paise = Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0') || 0);
  return match[1] ? -paise : paise;
}

export function formatPaise(paise: number): string {
  const sign = paise < 0 ? '−' : '';
  const abs = Math.abs(paise);
  return `${sign}₹${Math.floor(abs / 100).toLocaleString('en-IN')}${abs % 100 ? `.${String(abs % 100).padStart(2, '0')}` : ''}`;
}

// The file's own bytes decide its type, never its name or the browser's label.
export function imageExtension(bytes: Uint8Array): 'jpg' | 'png' | 'webp' | null {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'webp';
  return null;
}

const MESSAGES: Record<string, string> = {
  AMOUNT_ABOVE_PAYABLE: 'That is more than this store can be paid right now. Refresh and pay the payable amount or less.',
  UTR_ALREADY_USED: 'That UTR / transaction id is already recorded on another payout.',
  INVALID_UTR: 'Enter the UTR or UPI transaction id: 6 to 35 letters and digits.',
  PROOF_REQUIRED: 'Attach the payment screenshot.',
  NOTHING_TO_PAY: 'Enter an amount above zero.',
  INVALID_MODE: 'Choose how the money was sent.',
  INVALID_PAID_AT: 'The payment time must be within the last 30 days.',
  PAYOUT_KEY_REUSED: 'This form was already submitted with different details. Reload the page.',
  REASON_REQUIRED: 'Give a reason of at least 8 characters.',
  INVALID_AMOUNT: 'Enter a non-zero amount up to ₹1,00,000.',
  ORDER_NOT_THIS_STORE: 'That order is not from this store.',
};

export function ledgerErrorMessage(error: { message?: string } | null): string | null {
  return error?.message && MESSAGES[error.message] ? MESSAGES[error.message] : null;
}
