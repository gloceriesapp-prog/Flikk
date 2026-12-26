// `npx tsx src/navigation/statusGate.selfcheck.ts` from apps/partner.
import assert from 'node:assert';
import { statusGate } from './statusGate';

// First check still running.
assert.equal(statusGate({ statusKnown: false, checkSettled: false, checkFailed: false }), 'checking');
// The bug: a failed check with nothing known must never fall through to signup.
assert.equal(statusGate({ statusKnown: false, checkSettled: true, checkFailed: true }), 'unavailable');
// Retrying keeps the retry screen, not a flash of something else.
assert.equal(statusGate({ statusKnown: false, checkSettled: false, checkFailed: true }), 'unavailable');
// A saved status lets an approved owner in even when the check failed.
assert.equal(statusGate({ statusKnown: true, checkSettled: true, checkFailed: true }), 'ready');
assert.equal(statusGate({ statusKnown: true, checkSettled: false, checkFailed: false }), 'checking');
console.log('statusGate selfcheck passed');
