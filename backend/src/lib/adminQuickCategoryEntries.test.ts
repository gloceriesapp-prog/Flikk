import { describe, expect, it } from 'vitest';
import { missingQuickCategoryEntries } from '../../../apps/admin/src/lib/homeQuickCategoryEntries.js';

describe('Admin quick category entries', () => {
  it('keeps Christmas and Sweets discoverable when their app fallbacks have no database rows', () => {
    expect(missingQuickCategoryEntries([{ name: 'Grocery' }, { name: 'Fresh' }])).toEqual({ festival: true, sweets: true });
  });
  it('does not add duplicate editors when real tabs already exist', () => {
    expect(missingQuickCategoryEntries([{ name: ' Christmas ' }, { name: ' SWEETS ' }])).toEqual({ festival: false, sweets: false });
  });
  it.each(['Festivals', 'Festival', 'Festivalss', 'Navratri', 'Navartri', 'Navaratri'])('recognizes the existing %s seasonal destination', name => {
    expect(missingQuickCategoryEntries([{ name }]).festival).toBe(false);
  });
  it('does not confuse other sweet-related collections with the built-in Sweets destination', () => {
    expect(missingQuickCategoryEntries([{ name: 'Sweet boxes' }]).sweets).toBe(true);
  });
});
