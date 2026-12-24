'use strict';
// Welcome Ladder settings (delivery_settings.welcome_ladder), shared by the
// backend, Admin and tests. The v1 "three free deliveries" settings stay in
// delivery_settings.welcome_offer for history and are no longer read here.
// These amounts are only the starting values; Admin edits every one of them.
const STARTING_STEPS = [
  { step: 1, type: 'flat_off', amount: 50, giftItem: null, minCart: 199, validDays: 14 },
  { step: 2, type: 'flat_off', amount: 30, giftItem: null, minCart: 249, validDays: 14 },
  { step: 3, type: 'free_delivery', amount: null, giftItem: null, minCart: 249, validDays: 14 },
];
const DEFAULT_WELCOME_OFFER = Object.freeze({ schema: 2, enabled: false, slots: STARTING_STEPS.map(Object.freeze), ladderValidDays: 60,
  budget: null, startsAt: null, endsAt: null, deviceRule: true, failedDeliveryPolicy: 'consume', version: 1 });
const STEP_KEYS = new Set(['step', 'type', 'amount', 'giftItem', 'minCart', 'validDays']);

const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const isRupees = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
  && Math.abs(Math.round(value * 100) - value * 100) < 0.000001;
const isDays = value => Number.isInteger(value) && value >= 1 && value <= 365;

function validateStep(input, index) {
  const name = `Step ${index + 1}`;
  if (!isObject(input) || Object.keys(input).some(key => !STEP_KEYS.has(key))) throw new Error(`${name}: unknown setting.`);
  const { step, type, minCart, validDays } = input;
  const amount = input.amount ?? null;
  const giftItem = typeof input.giftItem === 'string' ? input.giftItem.trim() || null : input.giftItem ?? null;
  if (step !== index + 1) throw new Error('Steps must be numbered in order, starting at 1.');
  if (!isRupees(minCart, 0, 100000)) throw new Error(`${name}: enter a minimum order from ₹0 to ₹1,00,000.`);
  if (!isDays(validDays)) throw new Error(`${name}: valid days must be 1–365.`);
  if (type === 'flat_off') {
    if (!isRupees(amount, 1, 10000)) throw new Error(`${name}: enter a discount from ₹1 to ₹10,000.`);
    // Also guarantees the discount never exceeds the items it applies to.
    if (amount > minCart) throw new Error(`${name}: the discount cannot be more than the minimum order.`);
  } else if (type === 'free_delivery') {
    if (amount !== null) throw new Error(`${name}: free delivery has no amount.`);
  } else if (type === 'gift') {
    if (typeof giftItem !== 'string' || giftItem.length > 60) throw new Error(`${name}: name the gift (up to 60 characters).`);
    if (amount !== null && !isRupees(amount, 0, 10000)) throw new Error(`${name}: enter what the gift costs you, from ₹0 to ₹10,000.`);
  } else throw new Error(`${name}: choose money off, free delivery or a gift.`);
  if (type !== 'gift' && giftItem !== null) throw new Error(`${name}: only a gift step can have a gift item.`);
  return { step, type, amount, giftItem, minCart, validDays };
}

function validateWelcomeOffer(input) {
  if (!isObject(input)) throw new Error('Enter valid welcome offer settings.');
  if (Object.keys(input).some(key => !(key in DEFAULT_WELCOME_OFFER))) throw new Error('Unknown welcome offer setting.');
  const c = { ...DEFAULT_WELCOME_OFFER, ...input };
  if (c.schema !== 2) throw new Error('Reload the page: these welcome offer settings are out of date.');
  for (const key of ['enabled', 'deviceRule']) if (typeof c[key] !== 'boolean') throw new Error(`Invalid ${key}.`);
  if (!Array.isArray(c.slots) || c.slots.length < 1 || c.slots.length > 6) throw new Error('Use 1 to 6 steps.');
  if (!isDays(c.ladderValidDays)) throw new Error('The whole offer must last 1–365 days.');
  if (!Number.isInteger(c.version) || c.version < 1 || c.version > 2147483646) throw new Error('Invalid version.');
  if (c.budget !== null && !isRupees(c.budget, 0, 100000000)) throw new Error('Invalid campaign budget.');
  for (const key of ['startsAt', 'endsAt']) {
    if (c[key] !== null && (typeof c[key] !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(c[key]) || !Number.isFinite(Date.parse(c[key])))) throw new Error(`Invalid ${key}.`);
  }
  if (c.startsAt && c.endsAt && Date.parse(c.startsAt) >= Date.parse(c.endsAt)) throw new Error('End date must follow the start date.');
  if (!['consume', 'restore'].includes(c.failedDeliveryPolicy)) throw new Error('Invalid failed delivery policy.');
  return { ...c, slots: c.slots.map(validateStep) };
}

// "₹50 off", "Free delivery", "Free cloth bag" (Admin and website wording).
function welcomeRewardTitle({ type, amount, giftItem }) {
  if (type === 'flat_off') return `₹${amount} off`;
  if (type === 'free_delivery') return 'Free delivery';
  return `Free ${String(giftItem ?? 'gift').replace(/^[A-Z](?=[a-z])/, letter => letter.toLowerCase())}`;
}
module.exports = { DEFAULT_WELCOME_OFFER, validateWelcomeOffer, welcomeRewardTitle };
