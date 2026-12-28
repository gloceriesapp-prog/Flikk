export type { CatalogueProduct } from '@/lib/products';
export interface Options {
  stores: { id: string; name: string; district: string }[];
  categories: { id: string; name: string }[];
  subCategories: { id: string; name: string; category_id: string }[];
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (res.status === 401) {
    window.location.replace('/login');
    throw new Error('Signed out.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong.');
  return data as T;
}

export const rupees = (n: number) => `₹${Number.isInteger(n) ? n : n.toFixed(2)}`;
