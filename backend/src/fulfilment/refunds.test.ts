import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('../db/supabase.js', () => ({ supabase: { rpc: vi.fn() } }));
import { attemptProgress, processFulfilmentRefund, type FulfilmentRefundJob } from './refunds.js';
import { refundRequestKey, RazorpayError } from '../payments/razorpayClient.js';
const job: FulfilmentRefundJob = { fulfilment_refund: true, id: 'attempt', order_id: 'leg', scope_kind: 'trip', scope_id: 'trip', payment_id: 'pay_mock', captured_paise: 20000, amount_paise: 2000, request_key: 'key', request_paise: null, lease_token: 'lease' };
const d = { source: vi.fn(), list: vi.fn(), create: vi.fn(), save: vi.fn() };
beforeEach(() => {
 vi.resetAllMocks(); d.source.mockResolvedValue({ provider: 'razorpay', paymentId: job.payment_id });
 d.list.mockResolvedValue([]); d.save.mockResolvedValue(true);
 d.create.mockResolvedValue({ id: 'rfnd_mock', status: 'processing', amount: 2000, requestKey: refundRequestKey('key') });
});
it('freezes exact amount before calling the mocked existing transport', async () => {
 await processFulfilmentRefund(job,d); expect(d.save).toHaveBeenNthCalledWith(1,job,{request_paise:2000});
 expect(d.create).toHaveBeenCalledWith('pay_mock',refundRequestKey('key'),2000,expect.any(String));
 expect(d.save.mock.invocationCallOrder[0]).toBeLessThan(d.create.mock.invocationCallOrder[0]);
});
it('never attributes another leg refund to this debt',async()=>{
 d.list.mockResolvedValue([{id:'other',requestKey:'other',status:'completed',amount:2000}]);
 await processFulfilmentRefund(job,d); expect(d.create).toHaveBeenCalled();
 expect(d.save).toHaveBeenLastCalledWith(job,expect.objectContaining({status:'processing'}));
});
it('adopts its own exact key after a lost response',async()=>{
 d.list.mockResolvedValue([{id:'own',requestKey:refundRequestKey('key'),status:'completed',amount:2000}]);
 await processFulfilmentRefund(job,d); expect(d.create).not.toHaveBeenCalled();
 expect(d.save).toHaveBeenLastCalledWith(job,expect.objectContaining({status:'completed',provider_refund_id:'own'}));
});
it('does not send if the lease/cancellation fence refuses reservation',async()=>{
 d.save.mockResolvedValue(false);await processFulfilmentRefund(job,d);expect(d.create).not.toHaveBeenCalled();
});
it('requires review when other refunds exhaust capacity',async()=>{
 d.list.mockResolvedValue([{id:'other',amount:19000,status:'processing'}]);await processFulfilmentRefund(job,d);
 expect(d.create).not.toHaveBeenCalled();expect(d.save).toHaveBeenLastCalledWith(job,expect.objectContaining({status:'manual_required'}));
});
it('excludes failed refunds from reserved capacity',()=>{
 expect(attemptProgress([{id:'failed',amount:20000,status:'failed'}],'key',2000,20000).canCreate).toBe(true);
});
it('does not send a different body for the same provider key',async()=>{
 d.list.mockResolvedValue([{id:'own',requestKey:refundRequestKey('key'),status:'completed',amount:3000}]);
 await processFulfilmentRefund(job,d);expect(d.create).not.toHaveBeenCalled();
});
it('keeps timeout retries on the frozen key and amount',async()=>{
 d.create.mockRejectedValueOnce(new Error('timeout'));await processFulfilmentRefund(job,d);
 await processFulfilmentRefund({...job,request_paise:2000},d);
 expect(d.create.mock.calls.map(call=>call.slice(0,3))).toEqual(Array(2).fill(['pay_mock',refundRequestKey('key'),2000]));
});
it('distinguishes definite failure from recoverable low balance',async()=>{
 d.create.mockRejectedValueOnce(new RazorpayError(400,'BAD_REQUEST_ERROR','input_validation_failed'));
 await processFulfilmentRefund(job,d);expect(d.save).toHaveBeenLastCalledWith(job,expect.objectContaining({status:'failed'}));
 d.create.mockRejectedValueOnce(new RazorpayError(400,'BAD_REQUEST_ERROR','insufficient_balance'));
 await processFulfilmentRefund(job,d);expect(d.save).toHaveBeenLastCalledWith(job,expect.objectContaining({status:'processing'}));
});
it('never sends historic or mismatched payment refunds to the provider',async()=>{
 for(const source of [{provider:'legacy'},{provider:'razorpay',paymentId:'other'}]){d.source.mockResolvedValue(source);await processFulfilmentRefund(job,d);}
 expect(d.list).not.toHaveBeenCalled();expect(d.create).not.toHaveBeenCalled();
});
it('rejects zero, fractional and over-capture amounts',()=>{
 for(const amount of [0,-1,1.5,20001,NaN])expect(()=>attemptProgress([],'key',amount,20000)).toThrow();
});

it('requires manual reconciliation for duplicated provider keys instead of crediting one matching refund',async()=>{
 const own={requestKey:refundRequestKey('key'),status:'completed',amount:2000};
 d.list.mockResolvedValue([{...own,id:'one'},{...own,id:'two'}]);
 await processFulfilmentRefund(job,d);expect(d.create).not.toHaveBeenCalled();
 expect(d.save).toHaveBeenLastCalledWith(job,expect.objectContaining({status:'manual_required'}));
});

it('never releases a frozen item refund for a source or list read 404',async()=>{
 for(const stage of ['source','list'] as const){
  d.source.mockResolvedValue({provider:'razorpay',paymentId:job.payment_id});d.list.mockResolvedValue([]);d.save.mockClear();d.create.mockClear();
  d[stage].mockRejectedValueOnce(new RazorpayError(404,'BAD_REQUEST_ERROR','not_found'));
  await processFulfilmentRefund({...job,request_paise:2000},d);
  expect(d.create).not.toHaveBeenCalled();expect(d.save).toHaveBeenLastCalledWith(expect.any(Object),expect.objectContaining({status:'processing'}));
 }
});
