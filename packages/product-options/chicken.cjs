'use strict';

// Classify by catalogue category, never product name (e.g. chicken masala).
function isChickenCategory(category) {
  return typeof category === 'string' && /(^|[^a-z])chicken([^a-z]|$)/i.test(category);
}

function isChickenProduct({ category, name, cutOptionsEnabled }) {
  if (cutOptionsEnabled === true || isChickenCategory(category)) return true;
  // Existing raw chicken rows live in the broad Non Veg category. Match a
  // chicken name only inside raw-meat categories, never spices or pet food.
  const meat = typeof category === 'string' && /^(?:non[\s_-]*veg(?:etarian)?|meat(?:\s*(?:&|and)\s*seafood)?|meat,\s*poultry\s*&\s*seafood|poultry)$/i.test(category.trim());
  return meat && typeof name === 'string' && /(^|[^a-z])chicken([^a-z]|$)/i.test(name);
}

module.exports = { isChickenCategory, isChickenProduct };
