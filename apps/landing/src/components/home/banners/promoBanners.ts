// Home promo banners: Gloceries' own copy and photos. Each links into the
// live shop (category id from GET /category-sections, or a search), never to
// a store page. `bg` matches the photo's backdrop so the picture fades into
// the card.

export interface PromoBanner {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  href: string;
  image: string;
  bg: string;
  dark?: boolean;
}

export const PROMO_BANNERS: PromoBanner[] = [
  {
    id: 'fresh',
    eyebrow: 'Picked this morning',
    title: 'Fresh from local farms',
    subtitle: 'Fruits, greens & vegetables from shops near you',
    href: '/shop?category=80000000-0000-4000-8000-000000000001',
    image: '/images/cat_kitchen_restock.jpg',
    bg: '#CDEBDD',
  },
  {
    id: 'morning',
    eyebrow: 'Before your chai',
    title: 'Your morning, sorted',
    subtitle: 'Milk, curd, bread & eggs at your door',
    href: '/shop?category=80000000-0000-4000-8000-000000000003',
    image: '/images/cat_morning_needs.jpg',
    bg: '#F2E2B4',
  },
  {
    id: 'dairy',
    eyebrow: 'Always chilled',
    title: 'Dairy, delivered cold',
    subtitle: 'Kept cool from the shop fridge to yours',
    href: '/shop?category=80000000-0000-4000-8000-000000000003',
    image: '/images/essentials/dairy.png',
    bg: '#070B14',
    dark: true,
  },
  {
    id: 'staples',
    eyebrow: 'Monthly restock',
    title: 'Kitchen staples in one go',
    subtitle: 'Rice, atta, dal, oil & masalas',
    href: '/shop?category=80000000-0000-4000-8000-000000000004',
    image: '/images/essentials/grocery-staples.png',
    bg: '#FFFFFF',
  },
  {
    id: 'snacks',
    eyebrow: 'Movie night',
    title: "Snack o'clock",
    subtitle: 'Chips, namkeen & cold drinks, fast',
    href: '/shop?q=snacks',
    image: '/images/cat_snack_time.jpg',
    bg: '#F2D8D1',
  },
  {
    id: 'home',
    eyebrow: 'Clean home',
    title: 'Home care, restocked',
    subtitle: 'Cleaners, detergents & everyday essentials',
    href: '/shop?q=cleaner',
    image: '/images/cat_home_essentials.jpg',
    bg: '#E9EEF2',
  },
];
