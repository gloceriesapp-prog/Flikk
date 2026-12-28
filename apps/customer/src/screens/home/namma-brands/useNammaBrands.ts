import { useQuery } from '@tanstack/react-query';
import { fetchPopularBrands, type PopularBrand } from '../../../api/brands';
import { apiRequest } from '../../../api/client';
import { useLocationStore } from '../../../store/useLocationStore';

// The server's Namma Brands block needs this many cards to be worth a row.
const MIN_CARDS = 3;

interface NammaResponse {
  enabled: boolean;
  cards: { brand: { id: string; name: string; imageUrl: string | null; bannerUrl: string | null }; imageUrls: string[]; pill: string }[];
}

export interface NammaBrand {
  brand: PopularBrand;
  /** A product photo from a nearby shop, else the brand's own picture. */
  photoUrl: string;
  logoUrl: string | null;
  pill: string | null;
}

// Admin -> Namma Brands when it is on; until then, admin's popular brands.
export function useNammaBrands(): NammaBrand[] {
  const location = useLocationStore(state => state.location);
  const namma = useQuery({
    queryKey: ['home', 'namma-brands', location?.latitude, location?.longitude],
    enabled: !!location,
    queryFn: ({ signal }) => apiRequest<NammaResponse>(`/home/namma-brands?lat=${location!.latitude}&lng=${location!.longitude}`, { auth: false, signal }),
    staleTime: 60_000,
  });
  const popular = useQuery({ queryKey: ['home', 'popular-brands'], queryFn: ({ signal }) => fetchPopularBrands(signal), staleTime: 5 * 60_000 });

  const cards = namma.data?.enabled ? namma.data.cards : [];
  if (cards.length >= MIN_CARDS) {
    return cards.map(card => ({
      brand: { id: card.brand.id, name: card.brand.name, imageUrl: card.brand.imageUrl ?? '', bannerUrl: card.brand.bannerUrl },
      photoUrl: card.imageUrls[0]!, logoUrl: card.brand.imageUrl, pill: card.pill,
    }));
  }
  return (popular.data ?? []).filter(brand => brand.imageUrl).map(brand => ({ brand, photoUrl: brand.imageUrl, logoUrl: null, pill: null }));
}
