import { describe, expect, it } from 'vitest';
import {
  DEFAULT_VERTICALS,
  VERTICALS_COPY_KEY,
  isVerticalOpen,
  normalizeVerticals,
} from '../../../packages/home-content/verticals.js';
import { resolveVerticalsPayload } from './homeVerticals.js';

describe('homeVerticals config', () => {
  it('returns default verticals and platform hours when no override exists', () => {
    const payload = resolveVerticalsPayload(null, { ordering_opens_minute: 420, ordering_closes_minute: 1320 });
    expect(payload.verticals.map((v) => v.id)).toEqual(['glo-now', 'meat', 'puja', 'preorder', 'send']);
    expect(payload.platformHours).toEqual({ opensMinute: 420, closesMinute: 1320 });
    expect(payload.verticals[0]?.palette.accent).toBe('#D72620');
  });

  it('merges valid partial JSON overrides without dropping unspecified fields', () => {
    const override = JSON.stringify([
      {
        id: 'preorder',
        order: 1,
        label: 'Schedule & Save',
        palette: { pageHeader: '#DCEEEF', accent: '#0A4D5C' },
        hero: { kicker: 'BOOK EARLY', title: 'Reserve fresh,' },
        hours: { opensMinute: 360, closesMinute: 1200 },
        sla: { mode: 'slot', label: 'Pick a slot' },
        nav: { callToOrder: false, cart: true },
      },
      { id: 'send', enabled: false },
    ]);
    const payload = resolveVerticalsPayload({ [VERTICALS_COPY_KEY]: override }, null);
    const preorder = payload.verticals.find((v) => v.id === 'preorder')!;
    const send = payload.verticals.find((v) => v.id === 'send')!;
    expect(preorder.order).toBe(1);
    expect(preorder.label).toBe('Schedule & Save');
    expect(preorder.palette.pageHeader).toBe('#DCEEEF');
    expect(preorder.palette.card).toBe('#F3FAFB');
    expect(preorder.hero.kicker).toBe('BOOK EARLY');
    expect(preorder.hero.accentTitle).toBe('get it on your day.');
    expect(preorder.hours).toEqual({ opensMinute: 360, closesMinute: 1200 });
    expect(send.enabled).toBe(false);
    expect(payload.platformHours).toEqual({ opensMinute: 360, closesMinute: 1350 });
  });

  it('rejects malformed overrides, invalid colors, invalid hours, and unknown vertical ids', () => {
    expect(normalizeVerticals('{not-json')).toEqual(DEFAULT_VERTICALS);
    const merged = normalizeVerticals([
      { id: 'unknown-vertical', label: 'Nope' },
      {
        id: 'meat',
        palette: { header: 'red', accent: '#12345' },
        hours: { opensMinute: 1000, closesMinute: 500 },
        nav: { mode: 'invalid', tabs: [{ id: 'x', label: 'X', icon: 'nope' }] },
      },
    ]);
    const meat = merged.find((v) => v.id === 'meat')!;
    expect(merged.length).toBe(DEFAULT_VERTICALS.length);
    expect(meat.palette.header).toBe('#0B5E85');
    expect(meat.palette.accent).toBe('#0B5E85');
    expect(meat.hours).toBeNull();
    expect(meat.nav.mode).toBe('shop');
    expect(meat.nav.tabs.map((t) => t.id)).toEqual(['home', 'categories', 'deal-zone']);
  });

  it('evaluates per-vertical IST active hours and falls back to platform hours', () => {
    const platform = { opensMinute: 360, closesMinute: 1350 };
    // 08:00 IST = 02:30 UTC
    const morning = Date.parse('2026-12-21T02:30:00Z');
    // 13:00 IST = 07:30 UTC
    const afternoon = Date.parse('2026-12-21T07:30:00Z');
    const puja = { hours: { opensMinute: 360, closesMinute: 660 } }; // 6:00 AM - 11:00 AM IST
    expect(isVerticalOpen(puja, platform, morning)).toBe(true);
    expect(isVerticalOpen(puja, platform, afternoon)).toBe(false);
    expect(isVerticalOpen({ hours: null }, platform, afternoon)).toBe(true);
  });
});
