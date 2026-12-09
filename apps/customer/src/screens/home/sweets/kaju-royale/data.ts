// Temporary design data only. These IDs and display prices never enter cart,
// catalogue, checkout or analytics. Replace with real products when curated.
export const KAJU_PACKS = [{ id: '1kg', label: '1 kg', multiplier: 1 }] as const;
export const KAJU_PREVIEW_PRODUCTS = [
  {
    id: 'preview-kaju-barfi',
    name: 'Kaju Barfi',
    price: 350,
    artwork: 'classic',
    bestseller: true,
  },
  {
    id: 'preview-kaju-kesar',
    name: 'Kaju Kesar',
    price: 375,
    artwork: 'saffron',
    bestseller: false,
  },
  {
    id: 'preview-kaju-pista',
    name: 'Kaju Pista Roll',
    price: 375,
    artwork: 'rolls',
    bestseller: false,
  },
  { id: 'preview-kaju-rose', name: 'Kaju Rose', price: 390, artwork: 'rose', bestseller: false },
] as const;
export type KajuPreviewProduct = (typeof KAJU_PREVIEW_PRODUCTS)[number];
