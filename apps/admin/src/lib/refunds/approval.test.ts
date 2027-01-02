import assert from 'node:assert/strict';
import { test } from 'node:test';
import { needsRefundApproval, refundProblem } from './approval';

const cancelled = { paymentMethod: 'online', checkoutPaymentRejected: false };

test('a cancelled paid order waits until approved', () => {
  assert.equal(needsRefundApproval({ status: 'queued', approvedAt: null }, [cancelled]), true);
  assert.equal(needsRefundApproval({ status: 'queued', approvedAt: '2026-12-29T00:00:00Z' }, [cancelled]), false);
  assert.equal(needsRefundApproval({ status: 'completed', approvedAt: null }, [cancelled]), false);
  assert.equal(needsRefundApproval({ status: 'manual_required', approvedAt: null }, [cancelled]), false);
  assert.equal(needsRefundApproval(null, [cancelled]), false);
});

test('a charge for a closed checkout or a cash order never waits', () => {
  const job = { status: 'queued', approvedAt: null };
  assert.equal(needsRefundApproval(job, [{ ...cancelled, checkoutPaymentRejected: true }]), false);
  assert.equal(needsRefundApproval(job, [{ ...cancelled, paymentMethod: 'cod' }]), false);
});

test('problems are explained in plain words', () => {
  assert.match(refundProblem('processing', 'Provider reconciliation delayed (insufficient_balance)')!, /balance is too low.*by itself/);
  assert.match(refundProblem('failed', 'Refund awaiting merchant balance')!, /press Retry/);
  assert.match(refundProblem('failed', 'Provider reconciliation delayed (NA)')!, /did not send it/);
  assert.equal(refundProblem('processing', null), null);
  assert.equal(refundProblem('completed', 'old error'), null);
});
