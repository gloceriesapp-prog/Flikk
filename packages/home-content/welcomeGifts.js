// Display configuration only. Checkout must independently validate and fulfil
// any reward; changing these fields never changes prices or creates coupons.
const KEYS = {
  enabled: 'home.welcomeGifts.enabled',
  gift1Item: 'home.welcomeGifts.gift1Item',
  gift1Code: 'home.welcomeGifts.gift1Code',
  gift2Amount: 'home.welcomeGifts.gift2Amount',
  gift2Minimum: 'home.welcomeGifts.gift2Minimum',
  gift2Code: 'home.welcomeGifts.gift2Code',
  gift3Item: 'home.welcomeGifts.gift3Item',
  gift3Code: 'home.welcomeGifts.gift3Code',
};
export function readWelcomeGifts(copy = {}) {
  const text = (key, fallback) => String(copy[KEYS[key]] || fallback).trim().slice(0, 100);
  const money = key => { const raw = copy[KEYS[key]]; const value = raw?.trim() ? Number(raw) : NaN; return Number.isFinite(value) && value > 0 && value <= 10000 ? value : null; };
  const amount = money('gift2Amount'), minimum = money('gift2Minimum');
  return { enabled: copy[KEYS.enabled] !== 'false', gifts: [
    { title: 'FREE', detail: text('gift1Item', 'Curry leaves\n+ coriander'), code: text('gift1Code', 'OORU1'), configured: true },
    { title: amount ? `₹${amount} OFF` : 'LOCKED', detail: 'Fish or chicken', code: text('gift2Code', ''), configured: amount !== null && minimum !== null && amount <= minimum, minimum },
    { title: 'FREE', detail: text('gift3Item', '1 fresh coconut'), code: text('gift3Code', ''), configured: true },
  ] };
}
export function welcomeGiftsProblem(copy = {}) {
  const rawAmount = copy[KEYS.gift2Amount]?.trim(), rawMinimum = copy[KEYS.gift2Minimum]?.trim();
  for (const [name, raw] of [['discount', rawAmount], ['minimum spend', rawMinimum]]) {
    if (raw && (!Number.isFinite(Number(raw)) || Number(raw) <= 0 || Number(raw) > 10000)) return `Welcome gift ${name} must be between ₹0.01 and ₹10,000.`;
  }
  if (!!rawAmount !== !!rawMinimum) return 'Set both the Fresh Catch discount and minimum spend, or leave both blank.';
  if (rawAmount && Number(rawAmount) > Number(rawMinimum)) return 'The Fresh Catch discount cannot exceed its minimum spend.';
  return null;
}
