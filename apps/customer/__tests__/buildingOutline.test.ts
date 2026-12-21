const mockApi = jest.fn();
jest.mock('../src/api/client', () => ({ apiRequest: (...args: unknown[]) => mockApi(...args) }));
import { buildingOutlineKey, fetchBuildingOutline } from '../src/location/buildingOutline';

it('turns the backend [lng, lat] ring into map coordinates', async () => {
  mockApi.mockResolvedValue({ ring: [[74.75, 13.22], [74.7501, 13.22], [74.7501, 13.2201]] });
  await expect(fetchBuildingOutline({ latitude: 13.22005, longitude: 74.75005 })).resolves.toEqual([
    { latitude: 13.22, longitude: 74.75 }, { latitude: 13.22, longitude: 74.7501 }, { latitude: 13.2201, longitude: 74.7501 },
  ]);
  expect(mockApi).toHaveBeenCalledWith('/location/building?lat=13.220050&lng=74.750050', expect.objectContaining({ auth: false }));
});

it('shows nothing on open land or when the lookup fails, and shares a cache key on the same roof', async () => {
  mockApi.mockResolvedValue({ ring: null });
  await expect(fetchBuildingOutline({ latitude: 13.2, longitude: 74.7 })).resolves.toEqual([]);
  mockApi.mockRejectedValue(new Error('offline'));
  await expect(fetchBuildingOutline({ latitude: 13.2, longitude: 74.7 })).resolves.toEqual([]);
  expect(buildingOutlineKey({ latitude: 13.220051, longitude: 74.750049 })).toEqual(buildingOutlineKey({ latitude: 13.220049, longitude: 74.750051 }));
});
