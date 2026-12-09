// Temporary design samples, kept out of real catalogue/cart operations.
export const JALEBI_PREVIEW_PRODUCTS = [
  { id: 'jalebi-preview-jalebi', name: 'Jalebi', price: 105, artwork: 'jalebi' },
  { id: 'jalebi-preview-jahangir', name: 'Jahangir', price: 110, artwork: 'jahangir' },
  { id: 'jalebi-preview-badusha', name: 'Badusha', price: 105, artwork: 'badusha' },
] as const;
export type JalebiArtworkKind = (typeof JALEBI_PREVIEW_PRODUCTS)[number]['artwork'];
export const JALEBI_PACKS = [1000] as const;
