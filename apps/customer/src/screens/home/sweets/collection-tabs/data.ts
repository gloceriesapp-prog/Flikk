export const SWEETS_COLLECTIONS = [
  { id: 'picks', title: 'Parivar Picks' },
  { id: 'kaju', title: 'Kaju Specials' },
  { id: 'bengali', title: 'Bengali' },
  { id: 'namkeen', title: 'Namkeen' },
] as const;
export type SweetsCollection = (typeof SWEETS_COLLECTIONS)[number]['id'];
