import type { SweetsCategoryId } from '../sweetsCategories';

export interface TopSweetPreview {
  id: string;
  name: string;
  price: number;
  artwork: SweetsCategoryId;
  ribbon: string;
}
export const TOP_SWEET_PREVIEWS: readonly TopSweetPreview[] = [
  {
    id: 'top-sweet-mysore',
    name: 'Special Mysore Pak',
    price: 205,
    artwork: 'mysore-pak',
    ribbon: 'SIGNATURE',
  },
  { id: 'top-sweet-kaju', name: 'Kaju Katli', price: 350, artwork: 'kaju', ribbon: 'BESTSELLER' },
  {
    id: 'top-sweet-laddu',
    name: 'Motichoor Laddu',
    price: 180,
    artwork: 'laddu',
    ribbon: 'CLASSIC',
  },
  {
    id: 'top-sweet-rasmalai',
    name: 'Rasmalai',
    price: 190,
    artwork: 'bengali',
    ribbon: 'HOUSE PICK',
  },
  {
    id: 'top-sweet-peda',
    name: 'Rose Peda',
    price: 175,
    artwork: 'burfi-peda',
    ribbon: 'FAVOURITE',
  },
];
export const TOP_SWEET_PACKS = [1000] as const;
