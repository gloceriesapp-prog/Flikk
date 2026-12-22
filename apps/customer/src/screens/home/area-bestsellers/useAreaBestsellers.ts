// "Bestsellers in your area" (backend GET /browse/area-bestsellers): admin's
// tabs with their products, limited to stores that deliver to this pin.
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../../api/client';
import { mapApiProduct, type ApiProduct } from '../../../api/products';
import { useLocationStore } from '../../../store/useLocationStore';
import type { Product } from '../products/types';

export interface AreaTab { id: string; name: string; imageUrl: string | null; products: Product[] }
export interface AreaShelf { title: string; tabs: AreaTab[] }

export function useAreaBestsellers() {
  const location = useLocationStore((s) => s.location);
  return useQuery({
    queryKey: ['home', 'area-bestsellers', location?.latitude, location?.longitude],
    queryFn: async (): Promise<AreaShelf> => {
      const body = await apiRequest<{ title: string; tabs: (Omit<AreaTab, 'products'> & { products: ApiProduct[] })[] }>('/browse/area-bestsellers', { auth: false });
      return { title: body.title, tabs: body.tabs.map((tab) => ({ ...tab, products: tab.products.map(mapApiProduct) })) };
    },
    enabled: !!location,
    staleTime: 60_000,
  });
}
