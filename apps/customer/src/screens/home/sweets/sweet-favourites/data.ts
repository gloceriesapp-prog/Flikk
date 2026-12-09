import type { SweetsCategoryId } from '../sweetsCategories';

export interface SweetFavouritePreview {
  id: string;
  name: string;
  artwork: SweetsCategoryId | 'namkeen';
  weight: string;
  price: number;
  ribbon?: string;
}
// Isolated design samples; never sent to the production cart or checkout.
export const SWEET_FAVOURITES: readonly SweetFavouritePreview[] = [
  { id: 'favourite-kaju', name: 'Kaju Katli', artwork: 'kaju', weight: '250 g', price: 350 },
  {
    id: 'favourite-mysore',
    name: 'Mysore Pak',
    artwork: 'mysore-pak',
    weight: '250 g',
    price: 180,
  },
  { id: 'favourite-laddu', name: 'Motichoor Laddu', artwork: 'laddu', weight: '250 g', price: 160 },
  {
    id: 'favourite-bengali',
    name: 'Bengali Rasgulla',
    artwork: 'bengali',
    weight: '500 g',
    price: 220,
  },
  { id: 'favourite-peda', name: 'Milk Peda', artwork: 'burfi-peda', weight: '250 g', price: 190 },
  { id: 'favourite-burfi', name: 'Rose Burfi', artwork: 'burfi-peda', weight: '250 g', price: 210 },
];

// Offline placeholder for the shared section-heading image slot.
export const SWEET_FAVOURITES_HEADING_IMAGE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="132" height="132" viewBox="0 0 132 132"><rect width="132" height="132" rx="28" fill="#FFF1DD"/><ellipse cx="66" cy="96" rx="48" ry="13" fill="#E5CEAF"/><circle cx="45" cy="77" r="24" fill="#F48B2A"/><circle cx="88" cy="77" r="24" fill="#ED9B39"/><circle cx="66" cy="48" r="25" fill="#F5AB43"/><circle cx="59" cy="39" r="7" fill="#FFD08A"/></svg>')}`;
