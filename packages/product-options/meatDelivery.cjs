'use strict';
const MEAT_CATEGORY = 'Meat';
const MEAT_MIN_MINUTES = 45;
const DEFAULT_MEAT_WINDOW = Object.freeze({ category: MEAT_CATEGORY, minMinutes: 45, maxMinutes: 45, note: null });
const species = /(^|[^a-z])(chicken|mutton|goat|lamb|beef|pork|duck|turkey|poultry)([^a-z]|$)/i;
function isMeatProduct({ category, name }) {
  const label = typeof category === 'string' ? category.trim() : '';
  // The combined customer category also contains fish. Poultry in its title
  // must not give seafood the raw-meat preparation window.
  if (/^meat,\s*poultry\s*&\s*seafood$/i.test(label)) return typeof name === 'string' && species.test(name);
  if (species.test(label) || /^meat$/i.test(label)) return true;
  const mixed = /^(?:non[\s_-]*veg(?:etarian)?|meat\s*(?:&|and)\s*(?:fish|seafood))$/i.test(label);
  return mixed && typeof name === 'string' && species.test(name);
}
function withMeatDeliveryWindow(windows = []) {
  const saved = windows.find(w => w.category.trim().toLowerCase() === 'meat');
  const min = Math.max(MEAT_MIN_MINUTES, saved?.minMinutes ?? MEAT_MIN_MINUTES);
  const max = Math.max(min, saved?.maxMinutes ?? min);
  return [...windows.filter(w => w.category.trim().toLowerCase() !== 'meat'),
    saved ? { ...saved, category: MEAT_CATEGORY, minMinutes: min, maxMinutes: max } : { ...DEFAULT_MEAT_WINDOW }];
}
module.exports = { MEAT_CATEGORY, MEAT_MIN_MINUTES, DEFAULT_MEAT_WINDOW, isMeatProduct, withMeatDeliveryWindow };
