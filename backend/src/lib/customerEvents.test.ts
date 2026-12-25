import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EVENT_NAMES } from '../../../packages/shared/analytics/index.js';
import { MAX_EVENTS_PER_BATCH, parseCustomerEvents } from './customerEvents.js';

const NOW = Date.parse('2026-12-24T10:00:00Z');
const ID = '11111111-1111-4111-8111-111111111111';
const parse = (events: unknown, extra = {}) => parseCustomerEvents({ events, session_id: ID, app_version: '1.0.6', platform: 'android', ...extra }, NOW);

describe('customer funnel events', () => {
  it('keeps a declared event with its props', () => {
    expect(parse([{ name: 'add_to_cart', at: '2026-12-24T09:59:00Z', props: { product_id: ID, quantity: 2 } }])).toEqual([{
      name: 'add_to_cart', session_id: ID, props: { product_id: ID, quantity: 2 }, occurred_at: '2026-12-24T09:59:00.000Z', app_version: '1.0.6', platform: 'android',
    }]);
  });
  it('drops personal data, wherever it is put', () => {
    const personal = ['9876543210', '+91 98765 43210', 'asha@example.com', 'Asha K', '12 Temple Road', '1234567'];
    for (const value of personal) {
      const [row] = parse([{ name: 'payment_failed', props: { reason: value, method: value, phone: value, name: value } }], { app_version: value });
      expect(row!.props).toEqual({});
      expect(row!.app_version === null || value === '1234567').toBe(true);
      expect(parse([{ name: 'app_open' }], { session_id: value })[0]!.session_id).toBeNull();
      expect(parse([{ name: 'product_view', props: { product_id: value } }])[0]!.props).toEqual({});
    }
  });
  it('drops unknown names, and order_delivered, which only the database records', () => {
    expect(parse([{ name: 'order_delivered' }, { name: 'constructor' }, { name: 'x' }, null, 4])).toEqual([]);
    expect(parseCustomerEvents(null)).toEqual([]);
    expect(parse('app_open')).toEqual([]);
  });
  it('limits the batch and does not trust a wrong phone clock', () => {
    const rows = parse(Array.from({ length: 80 }, () => ({ name: 'app_open', at: '1999-01-01T00:00:00Z' })));
    expect(rows).toHaveLength(MAX_EVENTS_PER_BATCH);
    expect(rows[0]!.occurred_at).toBe('2026-12-24T10:00:00.000Z');
  });
  it('has the same names as the database', () => {
    const sql = readFileSync(join(__dirname, '../../migrations/20261224091000_customer_events.sql'), 'utf8');
    const list = /name IN \(([^)]*)\)/.exec(sql)![1]!;
    expect([...list.matchAll(/'(\w+)'/g)].map((m) => m[1]).sort()).toEqual([...EVENT_NAMES].sort());
  });
});
