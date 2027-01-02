import {beforeEach,expect,it,vi} from 'vitest';
const m=vi.hoisted(()=>({rpc:vi.fn(),source:vi.fn(),list:vi.fn(),create:vi.fn()}));
vi.mock('../db/supabase.js',()=>({supabase:{rpc:m.rpc}}));
vi.mock('./refundPayment.js',async load=>({...await load<typeof import('./refundPayment.js')>(),refundSource:m.source,listRefunds:m.list,createOrAdoptRefund:m.create}));
import { processTripRefund } from './tripRefunds.js';
import { RazorpayError, refundRequestKey } from './razorpayClient.js';
const job={id:'job-one',trip_id:'checkout-one',payment_id:'pay_one',target_paise:5000,request_key:'request-one',request_paise:null,provider_refund_id:null,lease_token:'lease',attempts:1,refunded_paise:0,status:'pending'};
beforeEach(()=>{vi.resetAllMocks();m.rpc.mockResolvedValue({data:true,error:null});m.source.mockResolvedValue({provider:'razorpay',paymentId:'pay_one'});m.list.mockResolvedValue([]);m.create.mockResolvedValue({id:'rfnd_one',requestKey:refundRequestKey(job.id),amount:5000,status:'processing'});});
it('uses captured payment, freezes amount and stores real provider refund ID',async()=>{await processTripRefund(job);expect(m.create).toHaveBeenCalledWith('pay_one',refundRequestKey(job.id),5000,expect.any(String));expect(m.rpc).toHaveBeenCalledWith('save_trip_refund',expect.objectContaining({p_patch:expect.objectContaining({request_paise:5000})}));expect(m.rpc).toHaveBeenCalledWith('save_trip_refund',expect.objectContaining({p_patch:expect.objectContaining({provider_refund_id:'rfnd_one'})}));});
it('adopts own receipt refund after lost response rather than creating twice',async()=>{m.list.mockResolvedValue([{id:'rfnd_existing',requestKey:refundRequestKey(job.id),amount:5000,status:'processing'}]);await processTripRefund(job);expect(m.create).not.toHaveBeenCalled();});
it('excludes failed refunds and never refunds historic provider through Razorpay',async()=>{m.source.mockResolvedValue({provider:'legacy'});await processTripRefund(job);expect(m.list).not.toHaveBeenCalled();expect(m.create).not.toHaveBeenCalled();expect(m.rpc).toHaveBeenCalledWith('save_trip_refund',expect.objectContaining({p_patch:expect.objectContaining({status:'manual_required'})}));});
it('keeps unknown financial outcomes retryable with the same frozen request',async()=>{m.create.mockRejectedValue(new Error('timeout'));await processTripRefund({...job,request_paise:5000});expect(m.rpc).toHaveBeenCalledWith('save_trip_refund',expect.objectContaining({p_patch:expect.objectContaining({release:true,next_attempt_at:expect.any(String)})}));});

it('keeps low-balance rejections retryable with the same frozen request',async()=>{
 m.create.mockRejectedValueOnce(new RazorpayError(400,'BAD_REQUEST_ERROR','insufficient_balance'));
 await processTripRefund({...job,request_paise:5000});
 expect(m.rpc).toHaveBeenLastCalledWith('save_trip_refund',expect.objectContaining({p_patch:expect.objectContaining({status:'processing',release:true,next_attempt_at:expect.any(String)})}));
 await processTripRefund({...job,request_paise:5000,attempts:2});
 expect(m.create).toHaveBeenNthCalledWith(2,'pay_one',refundRequestKey(job.id),5000,expect.any(String));
});
it('does not automatically retry an unknown permanent rejection',async()=>{
 m.create.mockRejectedValue(new RazorpayError(400,'BAD_REQUEST_ERROR','input_validation_failed'));
 await processTripRefund(job);
 expect(m.rpc).toHaveBeenLastCalledWith('save_trip_refund',expect.objectContaining({p_patch:expect.objectContaining({status:'manual_required'})}));
});
it('recognizes completion without sending another refund',async()=>{
 m.list.mockResolvedValue([{id:'rfnd_existing',amount:5000,status:'completed',requestKey:refundRequestKey(job.id)}]);
 await processTripRefund(job);expect(m.create).not.toHaveBeenCalled();
 expect(m.rpc).toHaveBeenLastCalledWith('save_trip_refund',expect.objectContaining({p_patch:expect.objectContaining({status:'completed'})}));
});

it('keeps frozen reservations on source and list 404 reads',async()=>{
 for(const stage of ['source','list'] as const){
  m.source.mockResolvedValue({provider:'razorpay',paymentId:'pay_one'});m.list.mockResolvedValue([]);m.rpc.mockClear();m.create.mockClear();
  m[stage].mockRejectedValueOnce(new RazorpayError(404,'BAD_REQUEST_ERROR','not_found'));
  await processTripRefund({...job,request_paise:5000});
  expect(m.create).not.toHaveBeenCalled();
  expect(m.rpc).toHaveBeenLastCalledWith('save_trip_refund',expect.objectContaining({p_patch:expect.objectContaining({status:'processing'})}));
  expect(m.rpc).toHaveBeenLastCalledWith('save_trip_refund',expect.objectContaining({p_patch:expect.objectContaining({definitive_failure:false})}));
 }
});
