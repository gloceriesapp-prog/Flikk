import { supabase } from '../db/supabase.js';
import { logger } from '../lib/logger.js';

// Every 15 minutes (scheduled_work 'cartReminders'). The database picks the
// due carts and queues the push in customer_notifications; the existing
// customerNotifications queue delivers it. See migration 20261207090000.
export async function runCartReminders(now: Date) {
  const { data, error } = await supabase.rpc('enqueue_cart_reminders', { p_now: now.toISOString(), p_limit: 200 });
  if (error) throw error;
  if (data) logger.info({ queued: data }, 'Cart reminders queued');
  return data as number;
}
