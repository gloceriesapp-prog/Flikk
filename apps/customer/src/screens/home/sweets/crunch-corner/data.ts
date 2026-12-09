// Temporary artwork and display prices; never submitted to real checkout.
export const CRUNCH_PREVIEW_PRODUCTS = [
  { id: 'crunch-kodubale', name: 'Kodubale', price: 100 },
  { id: 'crunch-chakli', name: 'Butter Chakli', price: 100 },
  { id: 'crunch-kadle', name: 'Masala Kadle', price: 100 },
] as const;
export const CRUNCH_PACKS = [1000] as const;
export type CrunchSample = (typeof CRUNCH_PREVIEW_PRODUCTS)[number];
