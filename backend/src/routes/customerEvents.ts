// POST /events — funnel event batches from the customer app
// (apps/customer/src/analytics). No sign-in: the funnel starts before login,
// and nothing sent or stored says who the customer is. 202 even when nothing
// was kept, so an app never retries a batch forever.
import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';
import { KEEP_DAYS, parseCustomerEvents } from '../lib/customerEvents.js';
import { TokenBudget } from '../security/admission.js';

export const customerEventsRouter = Router();
// Per address, in this process only. Many phones can share one mobile-network
// address, so it is loose; losing some analytics is fine.
const budget = new TokenBudget(20_000, 60, 60);

customerEventsRouter.post('/', async (req, res, next) => {
  try {
    const retry = budget.claim(req.ip || 'unknown');
    if (retry) {
      res.set('Retry-After', String(retry));
      throw new AppError(429, 'EVENTS_RATE_LIMITED', 'Too many analytics batches.');
    }
    const rows = parseCustomerEvents(req.body);
    if (rows.length) {
      const { error } = await supabase.from('customer_events').insert(rows);
      if (error) throw error;
    }
    res.status(202).json({ accepted: rows.length });
  } catch (err) {
    next(err);
  }
});

// Worker queue: old events have no use and the database has a size limit.
export async function pruneCustomerEvents() {
  const before = new Date(Date.now() - KEEP_DAYS * 86_400_000).toISOString();
  const { error } = await supabase.from('customer_events').delete().lt('received_at', before);
  if (error) throw error;
}
