'use strict';
const MEAT_CATEGORY = 'Meat';
const MEAT_MIN_MINUTES = 45;
const DEFAULT_MEAT_WINDOW = Object.freeze({ category: MEAT_CATEGORY, minMinutes: 45, maxMinutes: 45, note: null });
const species = /(^|[^a-z])(chicken|mutton|goat|lamb|beef|pork|duck|turkey|poultry)([^a-z]|$)/i;
// Meat, chicken, fish and seafood are cut or cleaned after the order, so they
// share the 45 minute window. Eggs, dry fish, masalas and pickles are not.
// SQL twin: public.is_meat_delivery_product. Change both together.
const notCut = /(^|[^a-z])(eggs?|dry|dried|masalas?|pickles?|powder)([^a-z]|$)/i;
const freshAisle = /^(?:meat|fish|seafood|poultry|non[\s_-]*veg(?:etarian)?|(?:meat|fish)\s*(?:&|and)\s*(?:fish|seafood|meat)|meat,\s*poultry\s*&\s*seafood)$/i;
function isMeatProduct({ category, name }) {
  const label = typeof category === 'string' ? category.trim() : '';
  if (/masala|spice/i.test(label) || notCut.test(label)) return false;
  if (typeof name === 'string' && notCut.test(name)) return false;
  return freshAisle.test(label) || species.test(label);
}
function withMeatDeliveryWindow(windows = []) {
  const saved = windows.find(w => w.category.trim().toLowerCase() === 'meat');
  const min = Math.max(MEAT_MIN_MINUTES, saved?.minMinutes ?? MEAT_MIN_MINUTES);
  const max = Math.max(min, saved?.maxMinutes ?? min);
  return [...windows.filter(w => w.category.trim().toLowerCase() !== 'meat'),
    saved ? { ...saved, category: MEAT_CATEGORY, minMinutes: min, maxMinutes: max } : { ...DEFAULT_MEAT_WINDOW }];
}
module.exports = { MEAT_CATEGORY, MEAT_MIN_MINUTES, DEFAULT_MEAT_WINDOW, isMeatProduct, withMeatDeliveryWindow };
