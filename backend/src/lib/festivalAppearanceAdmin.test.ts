import { afterEach, expect, it, vi } from 'vitest';
import { saveFestivalAppearance } from '../../../apps/admin/src/features/festival/festivalSettings.js';
const current = { tab_title: 'Christmas', tab_header_color: '#76090F', tab_background_color: '#F3F8F2', tab_header_image_url: null, tab_banner_image_url: 'https://images.gloceries.com/existing-banner.webp', tab_enabled: true, is_active: false, categories: [{ id: 'gifts', title: 'Gifts' }] };
afterEach(() => vi.unstubAllGlobals());
it('saves only the selected logo and preserves the existing welcome image and controls', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(current))).mockImplementationOnce(async (_url, init) => new Response(init.body));
  vi.stubGlobal('fetch', fetch);
  const saved = await saveFestivalAppearance({ tab_header_image_url: 'https://images.gloceries.com/logo.webp' });
  expect(saved).toEqual({ ...current, tab_header_image_url: 'https://images.gloceries.com/logo.webp' });
  expect(fetch.mock.calls[1]![1].method).toBe('PATCH');
});
it('updates the welcome image without clearing a concurrently updated logo', async () => {
  const latest = { ...current, tab_header_image_url: 'https://images.gloceries.com/new-logo.webp' };
  const fetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(latest))).mockImplementationOnce(async (_url, init) => new Response(init.body));
  vi.stubGlobal('fetch', fetch);
  expect(await saveFestivalAppearance({ tab_banner_image_url: 'https://images.gloceries.com/new-banner.webp' })).toEqual({ ...latest, tab_banner_image_url: 'https://images.gloceries.com/new-banner.webp' });
});
it('does not overwrite settings after a failed read and reports failed persistence', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(new Response('', { status: 503 })); vi.stubGlobal('fetch', fetch);
  await expect(saveFestivalAppearance({ tab_header_image_url: 'https://images.gloceries.com/logo.webp' })).rejects.toThrow('reload');
  expect(fetch).toHaveBeenCalledTimes(1);
  fetch.mockResolvedValueOnce(new Response(JSON.stringify(current))).mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Save rejected' }), { status: 400 }));
  await expect(saveFestivalAppearance({ tab_header_image_url: null })).rejects.toThrow('Save rejected');
});
