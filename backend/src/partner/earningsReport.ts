import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';

export const EARNINGS_PERIODS = ['today', 'week', 'month', 'all'] as const;
export type EarningsPeriod = typeof EARNINGS_PERIODS[number];

export function parseEarningsPeriod(value: unknown): EarningsPeriod {
  if (typeof value !== 'string' || !EARNINGS_PERIODS.includes(value as EarningsPeriod)) {
    throw new AppError(400, 'INVALID_EARNINGS_PERIOD', 'Choose today, week, month or all.');
  }
  return value as EarningsPeriod;
}

function integer(value: unknown): number {
  if ((typeof value !== 'number' && (typeof value !== 'string' || !/^-?\d+$/.test(value)))
    || !Number.isSafeInteger(Number(value))) {
    throw new AppError(503, 'EARNINGS_REPORT_UNAVAILABLE', 'Could not read your earnings. Please retry.');
  }
  return Number(value);
}

export async function storeEarningsReport(storeId: string, period: EarningsPeriod) {
  const { data, error } = await supabase.rpc('store_money_period_summary', { p_store: storeId, p_period: period });
  if (error) throw error;
  const row = data?.[0] as Record<string, unknown> | undefined;
  if (!row || typeof row.period_end !== 'string' || (row.period_start !== null && typeof row.period_start !== 'string')) {
    throw new AppError(503, 'EARNINGS_REPORT_UNAVAILABLE', 'Could not read your earnings. Please retry.');
  }
  return { period, balancePaise: integer(row.balance_paise), salesPaise: integer(row.sales_paise),
    paidPaise: integer(row.paid_paise), orderCount: integer(row.order_count),
    periodStart: row.period_start as string | null, periodEnd: row.period_end };
}
