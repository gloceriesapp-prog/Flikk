import { expect, it } from 'vitest';
import { metresToRing, pickBuilding, pointInRing, type Ring } from './buildingFootprint.js';

// ~11 m square house at Kaup.
const house: Ring = [[74.7500, 13.2200], [74.7501, 13.2200], [74.7501, 13.2201], [74.7500, 13.2201], [74.7500, 13.2200]];
const nextDoor: Ring = house.map(([lng, lat]) => [lng + 0.0003, lat]);

it('finds the house the pin is on', () => {
  expect(pointInRing(13.22005, 74.75005, house)).toBe(true);
  expect(pointInRing(13.22005, 74.7503, house)).toBe(false);
  expect(pickBuilding(13.22005, 74.75005, [nextDoor, house])).toBe(house);
});

it('snaps to a building just off its edge, but not to one across the road', () => {
  expect(metresToRing(13.22005, 74.75015, house)).toBeCloseTo(5.4, 0);
  expect(pickBuilding(13.22005, 74.75015, [house])).toBe(house); // ~5 m off
  expect(pickBuilding(13.22005, 74.7503, [house])).toBeNull(); // ~22 m off
});
