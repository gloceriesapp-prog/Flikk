import { CURATED_CARDS, curatedProducts } from '../src/screens/home/today-grid/curated/curatedCards';
import type { Product } from '../src/screens/home/products/types';
const product = (id: string, categoryLabel: string, name = id, isAvailable = true) => ({ id, categoryLabel, name, isAvailable } as Product);
const catalogue = [product('fish','Fish'),product('chicken','Chicken'),product('tomato','Vegetables'),product('apple','Fruits'),product('chips','Snacks'),product('uno','Toys','UNO Playing Cards'),product('soap','Personal Care'),product('gone','Fish','Fish',false)];
it('shows only the four requested editorial panels in fixed order', () => {
 expect(CURATED_CARDS.map(c=>c.id)).toEqual(['seafood','produce','snacks','games']);
});
it('uses only real available products belonging to each panel', () => {
 expect(curatedProducts('seafood',catalogue).map(p=>p.id)).toEqual(['fish']);
 expect(curatedProducts('produce',catalogue).map(p=>p.id)).toEqual(['tomato','apple']);
 expect(curatedProducts('snacks',catalogue).map(p=>p.id)).toEqual(['chips']);
 expect(curatedProducts('games',catalogue).map(p=>p.id)).toEqual(['uno']);
 expect(curatedProducts('seafood',[])).toEqual([]);
});

it('recognizes fish listed under Non Veg without including processed fish groceries', () => {
 expect(curatedProducts('seafood',[product('pomfret','Non Veg','White Pomfret'),product('pickle','Pickles','Fish Pickle')]).map(p=>p.id)).toEqual(['pomfret']);
});
it('keeps chicken out of the seafood panel after combining meat and seafood categories',()=>{
 const rows=[product('chicken','Meat, Poultry & Seafood','Broiler Skinless Chicken'),product('pomfret','Meat, Poultry & Seafood','White Pomfret'),product('disco','Meat, Poultry & Seafood','Disco / Finned Bulleye')];
 expect(curatedProducts('seafood',rows).map(p=>p.id)).toEqual(['pomfret','disco']);
});
