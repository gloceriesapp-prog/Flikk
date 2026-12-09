// Temporary design samples only; no production cart or checkout identities.
export const BURFI_PREVIEW_PRODUCTS = [
  {
    id: 'burfi-coconut',
    name: 'Coconut Burfi',
    price: 160,
    shape: 'square',
    fill: '#F3EEDB',
    top: '#FBF7E9',
  },
  {
    id: 'burfi-kesar',
    name: 'Kesar Peda',
    price: 175,
    shape: 'round',
    fill: '#F6C349',
    top: '#FFE28A',
  },
  {
    id: 'burfi-rose',
    name: 'Kova Rose Burfi',
    price: 175,
    shape: 'square',
    fill: '#F3ABC1',
    top: '#FAD1DF',
  },
  {
    id: 'burfi-mango',
    name: 'Mango Special Burfi',
    price: 185,
    shape: 'square',
    fill: '#FFB33F',
    top: '#FFD69A',
  },
  {
    id: 'burfi-pista',
    name: 'White Pista Peda',
    price: 160,
    shape: 'round',
    fill: '#D6E4B0',
    top: '#ECF1D4',
  },
  {
    id: 'burfi-pancharatna',
    name: 'Pancharatna',
    price: 185,
    shape: 'square',
    fill: '#D7A466',
    top: '#EDD0A8',
  },
] as const;
export type BurfiSample = (typeof BURFI_PREVIEW_PRODUCTS)[number];
