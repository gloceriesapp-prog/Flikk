import { supabase } from '../db/supabase.js';
import { logger } from '../lib/logger.js';
import { metrics } from '../observability/metrics.js';
import { performance } from 'node:perf_hooks';

// A dropped connection to Supabase (HTTP/2 GOAWAY, reset, timeout) is
// routine; the next poll retries it. Such a blip is a warning; it becomes an
// error (and reaches Sentry) only once it keeps failing.
const TRANSIENT = /fetch failed|GOAWAY|ECONNRESET|ETIMEDOUT|EAI_AGAIN|UND_ERR|socket hang up|other side closed|TimeoutError/i;
export const ALERT_AFTER_FAILURES = 3;
export function isTransientNetworkError(err: unknown): boolean {
  for (let e: unknown = err, depth = 0; e && depth < 4; e = (e as { cause?: unknown }).cause, depth++) {
    const { name, message, details, code } = e as { name?: unknown; message?: unknown; details?: unknown; code?: unknown };
    if ([name, message, details, code].some((part) => typeof part === 'string' && TRANSIENT.test(part))) return true;
  }
  return false;
}

export interface WorkClaim { name: string; lease_token: string; scheduled_for: string; attempts: number }
export type Job = (scheduledFor: Date, assertActive: () => Promise<void>) => Promise<unknown>;
export type Jobs = Record<string, Job>;

// How long a lease check stays good. The database leases a job for two minutes
// and nobody else can claim it in that time, so asking again within seconds
// only costs a request (riderDispatch alone made three every 10 seconds).
const LEASE_CHECK_MS = 10_000;

// Durable scheduling and per-job row leases are shared by worker replicas.
// Lease ownership is renewed before work and fenced again on completion.
export async function executeClaim(claim: WorkClaim, jobs: Jobs) {
  let lost = false;
  let renewing = false;
  let checkedAt = Date.now(); // the claim that brought us here
  const assertActive = async () => {
    if (lost) throw new Error('Job lease lost');
    const startedAt = Date.now();
    if (startedAt - checkedAt < LEASE_CHECK_MS) return;
    const { data, error } = await supabase.rpc('renew_scheduled_work', { p_name: claim.name, p_token: claim.lease_token });
    if (error || data !== true) { lost = true; throw error ?? new Error('Job lease lost'); }
    checkedAt = startedAt;
  };
  const heartbeat = setInterval(() => {
    if (renewing || lost) return;
    renewing = true;
    void assertActive().catch(err => logger.error({ err, job: claim.name }, 'Worker lease renewal failed'))
      .finally(() => { renewing = false; });
  }, 30000);
  heartbeat.unref();
  let failure: string | null = null;
  try {
    await assertActive();
    const job = jobs[claim.name];
    if (!job) throw new Error('Unknown scheduled job');
    await job(new Date(claim.scheduled_for), assertActive);
    await assertActive();
  } catch (err) {
    failure = 'Execution failed; see worker logs';
    logger.error({ err, job: claim.name, attempts: claim.attempts }, 'Scheduled job failed');
  } finally { clearInterval(heartbeat); }
  if (lost) return; // A replacement owns the job; never stamp its result.
  const { error } = await supabase.rpc('finish_scheduled_work', {
    p_name: claim.name, p_token: claim.lease_token, p_error: failure,
  });
  if (error) throw error;
}

// Queue consumers use the existing per-item SKIP LOCKED/lease contracts.
// Each replica may consume them; parallel replicas increase queue throughput
// without starting another singleton payout/dispatch/expiry scheduler.
// everyMs: pause between passes that leave nothing waiting; a pass that returns
// more:true is followed at once by the next.
export function startQueueConsumer(name: string, consume: (shouldStop: () => boolean) => Promise<unknown>, everyMs: number) {
  return startPoller(shouldStop => consume(shouldStop), name, everyMs);
}
// The shortest schedule is 10 seconds (riderDispatch).
const SCHEDULE_POLL_MS = 4_500;
export function startWorker(jobs: Jobs): () => Promise<void> {
  return startPoller(async () => {
    const { data, error } = await supabase.rpc('claim_scheduled_work', { p_limit: 1 });
    if (error) throw error;
    for (const claim of (data ?? []) as WorkClaim[]) await executeClaim(claim, jobs);
  }, 'scheduled-work', SCHEDULE_POLL_MS);
}
function startPoller(tick: (shouldStop: () => boolean) => Promise<unknown>, name: string, everyMs: number): () => Promise<void> {
  let stopped = false;
  let running: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout>;
  let failures = 0;
  const poll = () => {
    if (stopped) return;
    const started=performance.now();
    metrics.gauge('flikk_worker_running',1,{queue:name});
    let more=false;
    running = tick(() => stopped).then(result => {
      failures = 0; more=!!result && typeof result==='object' && 'more' in result && result.more===true;
      metrics.increment('flikk_worker_passes_total',{queue:name,outcome:'success'});
      metrics.gauge('flikk_worker_last_success_timestamp_seconds',Date.now()/1000,{queue:name});
    }).catch(err => {
      metrics.increment('flikk_worker_passes_total',{queue:name,outcome:'error'});
      failures++;
      if (isTransientNetworkError(err) && failures < ALERT_AFTER_FAILURES) logger.warn({ err, queue: name, failures }, 'Worker polling retrying after a connection blip');
      else logger.error({ err, queue: name, failures }, 'Worker polling failed');
    }).finally(() => {
      running = undefined;
      metrics.gauge('flikk_worker_running',0,{queue:name});
      metrics.observe('flikk_worker_pass_duration_seconds',(performance.now()-started)/1000,{queue:name});
      if (!stopped) timer = setTimeout(poll, more && !failures ? 25+Math.random()*75 : Math.max(everyMs, failures ? Math.min(30000, 1500 * 2 ** Math.min(failures, 4)) : 0) + Math.random() * Math.min(1500, everyMs / 10));
    });
  };
  poll();
  return async () => { stopped = true; clearTimeout(timer); await running; };
}
