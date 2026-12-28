import * as Location from 'expo-location';
import { readLocationNeed } from '../src/screens/home/unavailable-zone/useLiveCoverage';

jest.mock('expo-location', () => ({ getForegroundPermissionsAsync: jest.fn(), hasServicesEnabledAsync: jest.fn() }));

const permission = Location.getForegroundPermissionsAsync as jest.Mock;
const services = Location.hasServicesEnabledAsync as jest.Mock;

it.each([
  [{ status: 'undetermined', canAskAgain: true }, true, 'ask'],
  [{ status: 'denied', canAskAgain: false }, true, 'settings'],
  [{ status: 'granted', android: { accuracy: 'coarse' } }, true, 'settings'],
  [{ status: 'granted', android: { accuracy: 'fine' } }, false, 'gps'],
  [{ status: 'granted', android: { accuracy: 'fine' } }, true, null],
])('permission %j with GPS %s needs %s', async (state, gps, need) => {
  permission.mockResolvedValue(state);
  services.mockResolvedValue(gps);
  expect(await readLocationNeed()).toBe(need);
});
