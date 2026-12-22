import { expect, it, vi } from 'vitest';
vi.mock('../db/supabase.js', () => ({ supabase: {} }));
import { notificationText } from './notificationText.js';
it('localizes order text while keeping unknown messages in English', () => {
  expect(
    notificationText({ title: 'Order received', body: 'Your shop is preparing your order.' }, 'hi'),
  ).toEqual({ title: 'ऑर्डर मिल गया', body: 'दुकान आपका ऑर्डर तैयार कर रही है।' });
  expect(notificationText({ title: 'Custom announcement', body: 'Brand launch' }, 'kn')).toEqual({
    title: 'Custom announcement',
    body: 'Brand launch',
  });
});
it('uses only exact reviewed notification sources and falls back for Tulu', () => {
  const row = {
    title: 'Order delivered',
    body: 'Your delivery is complete. View your order details.',
    event: 'delivered',
  };
  expect(notificationText(row, 'tcy').title).toBe(row.title);
  expect(
    notificationText(row, 'kn', [
      {
        entity_id: 'delivered',
        locale: 'kn',
        source: { title: 'Old wording' },
        translated: { title: 'wrong' },
      },
    ]).title,
  ).not.toBe('wrong');
  expect(
    notificationText(row, 'tcy', [
      {
        entity_id: 'delivered',
        locale: 'tcy',
        source: { title: row.title },
        translated: { title: 'reviewed title' },
      },
    ]).title,
  ).toBe('reviewed title');
});
