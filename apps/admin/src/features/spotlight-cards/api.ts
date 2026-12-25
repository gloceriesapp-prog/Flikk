import type { SpotlightCard } from '../../../../../packages/home-content/spotlightCards.js';
import type { SpotlightCardsAdminResponse } from './types';

async function readJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

export async function fetchSpotlightCardsAdmin(): Promise<SpotlightCardsAdminResponse> {
  const res = await fetch('/api/spotlight-cards', { cache: 'no-store' });
  return readJson<SpotlightCardsAdminResponse>(res);
}

export async function saveSpotlightCardsAdmin(
  payload: { enabled: boolean; heading: string; cards: SpotlightCard[] },
  revision: string | null,
): Promise<Omit<SpotlightCardsAdminResponse, 'categories' | 'subcategories' | 'tabs' | 'sections'>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  headers['X-Content-Revision'] = revision ?? 'new';
  const res = await fetch('/api/spotlight-cards', {
    method: 'PUT',
    headers,
    body: JSON.stringify(payload),
  });
  return readJson<Omit<SpotlightCardsAdminResponse, 'categories' | 'subcategories' | 'tabs' | 'sections'>>(res);
}

export async function uploadSpotlightImage(file: File): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  form.append('bucket', 'banners');
  const res = await fetch('/api/upload', { method: 'POST', body: form });
  const data = await readJson<{ url: string }>(res);
  return data.url;
}
