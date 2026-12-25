import { useQueries } from '@tanstack/react-query';
import { useIsFocused } from '@react-navigation/native';
import { useAuthStore } from '../../../../store/useAuthStore';
import { useLocationStore } from '../../../../store/useLocationStore';
import { fetchCardPage, type GridCard } from '../api';

type Location = { latitude: number; longitude: number } | null | undefined;

// One key for a card's products, shared with the panel so each card loads once.
export const cardProductsKey = (card: GridCard, slot: string, location: Location, customerId: string | null | undefined) =>
  ['home', 'today-grid', 'carousel-products', card.id, location?.latitude, location?.longitude, customerId, slot, card.target] as const;

// A card with no artwork and no available product would be an empty box, so it
// leaves the row. Cards still loading or failed to load stay.
export function useCardsWithContent(cards: GridCard[], slot: string): GridCard[] {
  const focused = useIsFocused();
  const location = useLocationStore(state => state.location);
  const customerId = useAuthStore(state => state.customerId);
  const results = useQueries({ queries: cards.map(card => ({
    queryKey: cardProductsKey(card, slot, location, customerId),
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchCardPage(card.id, signal),
    enabled: focused, staleTime: 60_000, gcTime: 30 * 60_000, retry: 1,
  })) });
  return cards.filter((card, index) => {
    const data = results[index]?.data;
    return !!card.imageUrl || !data || data.products.some(product => product.isAvailable !== false);
  });
}
