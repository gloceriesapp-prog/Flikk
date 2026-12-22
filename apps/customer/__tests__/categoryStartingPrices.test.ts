import { categoryStartingPrices } from '../src/screens/home/sweets/categoryStartingPrices';

it('uses the cheapest available pack and excludes sold-out prices', () => {
  expect(categoryStartingPrices([
    { name: 'Kaju Katli', price: 350, variants: [
      { id: 'small', label: '100 g', price: 140, isAvailable: true },
      { id: 'sold', label: '50 g', price: 70, isAvailable: false },
    ] },
    { name: 'Kaju Kesar', price: 130 },
    { name: 'Mysore Pak', price: 90, availableQuantity: 0 },
    { name: 'Rasgulla', price: 80 },
  ])).toEqual({ kaju: 130, bengali: 80 });
});
it('hides missing or invalid starting prices', () => {
  expect(categoryStartingPrices([
    { name: 'Laddu', price: NaN },
    { name: 'Jalebi', price: 0 },
    { name: 'Milk Peda', price: 50, isAvailable: false },
  ])).toEqual({});
});
