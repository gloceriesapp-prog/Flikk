'use strict';
const DEFAULT_WELCOME_OFFER = Object.freeze({ enabled: false, identityMode: 'phone', feeScope: 'delivery_only', limit: 3, minCartValue: 0, maxDistanceKm: 12,
  startsAt: null, endsAt: null, validityDays: null, budget: null, failedDeliveryPolicy: 'consume', version: 1 });
function validateWelcomeOffer(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Enter valid welcome offer settings.');
  const allowed = new Set(Object.keys(DEFAULT_WELCOME_OFFER));
  if (Object.keys(input).some(key => !allowed.has(key))) throw new Error('Unknown welcome offer setting.');
  const c = { ...DEFAULT_WELCOME_OFFER, ...input };
  if (typeof c.enabled !== 'boolean') throw new Error('Choose whether the welcome offer is enabled.');
  if (c.identityMode !== 'phone') throw new Error('Only verified phone eligibility is available in this rollout.');
  if (c.feeScope !== 'delivery_only') throw new Error('The welcome offer can waive delivery only. Handling is charged normally.');
  for (const [key, min, max, integer] of [['limit',1,3,true],['minCartValue',0,1000000,false],['maxDistanceKm',0.1,100,false],['version',1,2147483647,true]]) {
    if (typeof c[key] !== 'number' || !Number.isFinite(c[key]) || c[key]<min || c[key]>max || (integer && !Number.isInteger(c[key]))) throw new Error(`Invalid ${key}.`);
  }
  for (const key of ['startsAt','endsAt']) if (c[key] !== null && (typeof c[key]!=='string' || !/^\d{4}-\d{2}-\d{2}T/.test(c[key]) || !Number.isFinite(Date.parse(c[key])))) throw new Error(`Invalid ${key}.`);
  if (c.startsAt && c.endsAt && Date.parse(c.startsAt)>=Date.parse(c.endsAt)) throw new Error('End date must follow the start date.');
  if (c.validityDays!==null && (!Number.isInteger(c.validityDays) || c.validityDays<1 || c.validityDays>3650)) throw new Error('Validity must be 1–3650 days or blank.');
  if (c.budget!==null && (typeof c.budget!=='number' || !Number.isFinite(c.budget) || c.budget<0 || c.budget>100000000 || Math.abs(Math.round(c.budget*100)-c.budget*100)>0.000001)) throw new Error('Invalid campaign budget.');
  if (!['consume','restore'].includes(c.failedDeliveryPolicy)) throw new Error('Invalid failed delivery policy.');
  return c;
}
module.exports = { DEFAULT_WELCOME_OFFER, validateWelcomeOffer };
