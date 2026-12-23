import { afterEach, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
vi.mock('../db/supabase.js', () => ({ supabase: { rpc } }));
const logger = vi.hoisted(() => ({ error: vi.fn(), warn: vi.fn() }));
vi.mock('../lib/logger.js', () => ({ logger }));
import { ALERT_AFTER_FAILURES, executeClaim, isTransientNetworkError } from './runner.js';
const claim = {name:'weekly',lease_token:'token',scheduled_for:'2026-09-14T03:30:00Z',attempts:2};
afterEach(() => vi.clearAllMocks());
it('runs with the persisted schedule time and fences completion', async () => {
  rpc.mockResolvedValue({data:true,error:null});
  const job=vi.fn(async (_date, guard) => {await guard();});
  await executeClaim(claim,{weekly:job});
  expect(job.mock.calls[0]![0].toISOString()).toBe(new Date(claim.scheduled_for).toISOString());
  expect(rpc).toHaveBeenLastCalledWith('finish_scheduled_work',{p_name:'weekly',p_token:'token',p_error:null});
});
it('does not finish a job whose lease was lost while it ran', async () => {
  vi.useFakeTimers();
  try {
    rpc.mockResolvedValue({data:false,error:null});
    await executeClaim(claim,{weekly:async()=>{vi.setSystemTime(Date.now()+11_000);}});
    expect(rpc.mock.calls.map(([name]) => name)).toEqual(['renew_scheduled_work']);
  } finally {vi.useRealTimers();}
});
it('trusts a fresh lease instead of asking the database again', async () => {
  rpc.mockResolvedValue({data:true,error:null});
  await executeClaim(claim,{weekly:async (_date,guard)=>{await guard();await guard();}});
  expect(rpc.mock.calls.map(([name]) => name)).toEqual(['finish_scheduled_work']);
});
it('records a retry instead of marking a failed run successful', async () => {
  rpc.mockResolvedValue({data:true,error:null});
  await executeClaim(claim,{weekly:async()=>{throw new Error('DB unavailable');}});
  expect(rpc).toHaveBeenLastCalledWith('finish_scheduled_work',expect.objectContaining({p_error:expect.any(String)}));
});
it('stops guarded side effects after lease ownership is lost during work', async () => {
  vi.useFakeTimers();
  try {
    rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:false,error:null});
    const sideEffect=vi.fn();
    await executeClaim(claim,{weekly:async (_date,guard)=>{
      for (let i=0;i<2;i++) {vi.setSystemTime(Date.now()+11_000);await guard();sideEffect();}
    }});
    expect(sideEffect).toHaveBeenCalledOnce();
    expect(rpc.mock.calls.some(([name])=>name==='finish_scheduled_work')).toBe(false);
  } finally {vi.useRealTimers();}
});
it('does not overlap a queue batch locally and drains it before stopping', async () => {
  vi.useFakeTimers();
  try {
    const { startQueueConsumer } = await import('./runner.js');
    let finish!: () => void;
    const consume=vi.fn(()=>new Promise<void>(resolve=>{finish=resolve;}));
    const stop=startQueueConsumer('outbox',consume,1500);
    await vi.advanceTimersByTimeAsync(10000);
    expect(consume).toHaveBeenCalledOnce();
    const stopped=stop();finish();await stopped;
    await vi.advanceTimersByTimeAsync(30000);
    expect(consume).toHaveBeenCalledOnce();
  } finally {vi.useRealTimers();}
});

it('treats a dropped Supabase connection as a blip, other failures as errors', () => {
  const goaway = { message: 'TypeError: fetch failed', details: 'Caused by: InformationalError: HTTP/2: "GOAWAY" frame received with code 0', code: '' };
  expect(isTransientNetworkError(goaway)).toBe(true);
  expect(isTransientNetworkError(new Error('Media cleanup claim failed', { cause: goaway }))).toBe(true);
  expect(isTransientNetworkError(new Error('column products.quick_tab_key does not exist'))).toBe(false);
  expect(isTransientNetworkError(null)).toBe(false);
});
it('warns on connection blips and only reports an error once they keep failing', async () => {
  vi.useFakeTimers();
  try {
    const { startQueueConsumer } = await import('./runner.js');
    const tick = vi.fn(async () => { throw new TypeError('fetch failed'); });
    const stop = startQueueConsumer('outbox', tick, 1500);
    for (let i = 0; i < ALERT_AFTER_FAILURES + 1 && tick.mock.calls.length <= ALERT_AFTER_FAILURES; i++) await vi.advanceTimersByTimeAsync(35000);
    await stop();
    expect(tick.mock.calls.length).toBeGreaterThanOrEqual(ALERT_AFTER_FAILURES);
    expect(logger.warn).toHaveBeenCalledTimes(ALERT_AFTER_FAILURES - 1);
    expect(logger.error).toHaveBeenCalledWith(expect.objectContaining({ failures: ALERT_AFTER_FAILURES }), 'Worker polling failed');
  } finally { vi.useRealTimers(); }
});
it('waits the queue\'s own pause when idle, and drains a backlog at once', async () => {
  vi.useFakeTimers();
  try {
    const { startQueueConsumer } = await import('./runner.js');
    const consume = vi.fn().mockResolvedValueOnce({ more: true }).mockResolvedValue({ more: false });
    const stop = startQueueConsumer('outbox', consume, 60_000);
    await vi.advanceTimersByTimeAsync(200);
    expect(consume).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(59_000);
    expect(consume).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(consume).toHaveBeenCalledTimes(3);
    await stop();
  } finally { vi.useRealTimers(); }
});
it('idle polling stays within the Supabase egress budget', async () => {
  const { queues, queueEveryMs } = await import('./jobs.js');
  expect(Object.keys(queueEveryMs).sort()).toEqual(Object.keys(queues).sort());
  const perDay = Object.values(queueEveryMs).reduce((sum, ms) => sum + 86_400_000 / ms, 0);
  expect(perDay).toBeLessThan(60_000); // was about 700,000
});
