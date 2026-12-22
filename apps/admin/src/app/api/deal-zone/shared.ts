import { NextResponse } from 'next/server';

const PENDING_CODES = new Set(['42P01', '42703', '42883', 'PGRST202', 'PGRST204', 'PGRST205']);

export function isDealZonePending(error: { code?: string } | null): boolean {
  return !!error && PENDING_CODES.has(error.code ?? '');
}

export function dealZonePendingResponse() {
  return NextResponse.json(
    {
      error: 'Deal Zone needs its database migration first (20261222123000_deal_zone.sql).',
      pending: true,
    },
    { status: 503 },
  );
}

export function dealZoneFailed(action: string, error: { code?: string; message?: string } | null) {
  if (isDealZonePending(error)) return dealZonePendingResponse();
  console.error(`Deal Zone ${action} failed`, { code: error?.code });
  return NextResponse.json({ error: `Could not ${action}.` }, { status: 500 });
}

export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

export function parseSchedule(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
