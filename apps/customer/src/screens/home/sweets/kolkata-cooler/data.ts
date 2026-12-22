// Design previews only; these samples are never added to the real cart.
export const KOLKATA_PREVIEW_PRODUCTS = [
  { id: 'cooler-rasgulla', name: 'Rasgulla', price: 90, tone: 'cream' },
  { id: 'cooler-rasmalai', name: 'Rasmalai', price: 90, tone: 'saffron' },
  { id: 'cooler-gulab-jamun', name: 'Gulab Jamun', price: 80, tone: 'brown' },
] as const;
export const COOLER_PACKS = [1000] as const;
export type CoolerSample = (typeof KOLKATA_PREVIEW_PRODUCTS)[number];
