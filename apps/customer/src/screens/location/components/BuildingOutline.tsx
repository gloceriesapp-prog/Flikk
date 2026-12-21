import { Polygon } from 'react-native-maps';
import { useQuery } from '@tanstack/react-query';
import { buildingOutlineKey, fetchBuildingOutline } from '../../../location/buildingOutline';
import type { Coordinates } from '../../../location/geocoding';

// Blue outline and soft fill on the building the delivery pin rests on, so
// the customer sees which house the order goes to. Hidden while the map is
// moving and wherever no outline is known.
export function BuildingOutline({ coordinate, visible }: { coordinate: Coordinates; visible: boolean }) {
  const { data } = useQuery({
    queryKey: buildingOutlineKey(coordinate),
    queryFn: () => fetchBuildingOutline(coordinate),
    enabled: visible,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  });
  if (!visible || !data || data.length < 3) return null;
  return <Polygon testID="building-outline" coordinates={data} strokeColor="#155DFC" strokeWidth={2.5} lineJoin="round" fillColor="rgba(21,93,252,0.18)" zIndex={1} />;
}
