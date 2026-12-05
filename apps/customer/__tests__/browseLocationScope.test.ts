import { isDeliveryBrowseQuery, sameDeliveryCoordinates } from '../src/location/browseScope';
it('does not treat address-label edits as a delivery change, and never rounds distinct pins together', () => {
  const pin = { latitude: 13, longitude: 74, addressLabel: 'Old name' };
  const renamed = { ...pin, addressLabel: 'New name' };
  expect(sameDeliveryCoordinates(pin, renamed)).toBe(true);
  expect(sameDeliveryCoordinates(pin, { ...pin, longitude: 74.000001 })).toBe(false);
  expect(sameDeliveryCoordinates(null, pin)).toBe(false);
  expect(sameDeliveryCoordinates(null, null)).toBe(true);
});
it('keeps global layouts but resets assortment, coverage and search for a new pin', () => {
  for (const key of [['home', 'sections'], ['home', 'seasonal-section'], ['home', 'festival-greeting'], ['home', 'store-types'], ['home-content'], ['home-tabs'], ['my-orders'], ['profile']])
    expect(isDeliveryBrowseQuery(key)).toBe(false);
  for (const key of [['home', 'picks'], ['home', 'nearby-stores'], ['home', 'everyday-essentials'], ['home', 'groceries'], ['home', 'today-grid'], ['search', 'products'], ['store-list'], ['category-detail', 'products']])
    expect(isDeliveryBrowseQuery(key)).toBe(true);
});
