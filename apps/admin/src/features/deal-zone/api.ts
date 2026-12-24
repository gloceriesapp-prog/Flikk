import type { DealZoneHeroConfig } from '../../../../../packages/home-content/dealZone.js';
import type {
  CatalogProductHit,
  DealZoneAdminResponse,
  DealZoneCoinDTO,
  DealZoneProductItem,
  DealZoneSectionDTO,
} from './types';

async function readJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status})`);
  return data;
}

export async function fetchDealZoneAdmin(): Promise<DealZoneAdminResponse> {
  const res = await fetch('/api/deal-zone', { cache: 'no-store' });
  return readJson<DealZoneAdminResponse>(res);
}

export async function createDealZoneSection(payload: Omit<DealZoneSectionDTO, 'id' | 'items'>): Promise<void> {
  const res = await fetch('/api/deal-zone', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await readJson(res);
}

export async function updateDealZoneSections(sections: Array<Omit<DealZoneSectionDTO, 'items'>>): Promise<void> {
  const res = await fetch('/api/deal-zone', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sections }),
  });
  await readJson(res);
}

export async function deleteDealZoneSection(id: string): Promise<void> {
  const res = await fetch(`/api/deal-zone?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  await readJson(res);
}

export async function searchCatalogProducts(query: string, discountedOnly: boolean): Promise<CatalogProductHit[]> {
  const params = new URLSearchParams();
  if (query.trim().length >= 2) params.set('q', query.trim());
  if (discountedOnly) params.set('discounted', '1');
  const res = await fetch(`/api/deal-zone/products?${params.toString()}`, { cache: 'no-store' });
  const data = await readJson<{ products: CatalogProductHit[] }>(res);
  return data.products;
}

export async function saveSectionProducts(sectionId: string, items: DealZoneProductItem[]): Promise<void> {
  const res = await fetch('/api/deal-zone/products', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sectionId,
      items: items.map((item) => ({
        productId: item.productId,
        priceHighlight: item.priceHighlight,
        promoTag: item.promoTag,
      })),
    }),
  });
  await readJson(res);
}

export async function saveDealZoneCoins(coins: DealZoneCoinDTO[]): Promise<void> {
  const res = await fetch('/api/deal-zone/coins', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ coins }),
  });
  await readJson(res);
}

export async function saveDealZoneHero(hero: DealZoneHeroConfig): Promise<void> {
  const res = await fetch('/api/deal-zone/hero', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(hero),
  });
  await readJson(res);
}
