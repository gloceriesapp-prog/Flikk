import type { IconComponent } from '@/components/icons';
import {
  PackageSearch,
  AlarmClock,
  Banknote,
  Bell,
  CreditCard,
  Gift,
  Bike,
  Boxes,
  Coins,
  FileText,
  ImageIcon,
  LayoutGrid,
  LayoutDashboard,
  Map,
  Megaphone,
  Package,
  PartyPopper,
  RotateCcw,
  Route,
  Rocket,
  Sparkles,
  Tag,
  Ticket,
  Truck,
  UserCheck,
  Users,
  Star,
  Store,
  Home,
  Wallet,
} from '@/components/icons';

// Sidebar information architecture. Each topic is one entry; pages that belong
// to the same topic are its tabs (drawn by SectionTabs under the top bar), so
// no route moves and old links keep working. This list is the only place the
// grouping is written: sidebar, tabs, badges and breadcrumb all read it.
export interface NavTab {
  href: string;
  label: string;
}

export interface NavItem extends NavTab {
  icon: IconComponent;
  /** The pages under this entry, first one first. `href` is the first of them. */
  tabs?: NavTab[];
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

const page = (href: string, label: string, icon: IconComponent): NavItem => ({ href, label, icon });
function section(label: string, icon: IconComponent, tabs: [string, string][]): NavItem {
  return { href: tabs[0][0], label, icon, tabs: tabs.map(([href, name]) => ({ href, label: name })) };
}

// Rendered on its own above the groups — the one dashboard-wide snapshot.
export const OVERVIEW_ITEM: NavItem = page('/overview', 'Overview', LayoutDashboard);

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Operations',
    items: [
      page('/approvals', 'Approvals', UserCheck),
      page('/orders', 'Orders', Package),
      page('/dispatch', 'Trips & dispatch', Route),
    ],
  },
  {
    title: 'Home screen',
    items: [
      section('Quick categories', Home, [['/home-categories', 'Categories'], ['/home-content', 'Page builder'], ['/quick-category-banners', 'Header banners']]),
      section('“All” tab', LayoutGrid, [['/home-map', 'What’s on Home'], ['/home-sections', 'Layout'], ['/section-headings', 'Section headers'], ['/festive-panel', 'Welcome block']]),
      section('Cards & banners', Sparkles, [['/spotlight-cards', 'Spotlight'], ['/category-cards', 'Category cards'], ['/sliding-banners', 'Sliding'], ['/wave-banner', 'Wave']]),
      section('Header colours', LayoutGrid, [['/home-header', 'Home'], ['/category-header-colors', 'Categories']]),
      section('Brands', Tag, [['/namma-brands', 'Namma Brands'], ['/popular-brands', 'Popular Brands']]),
      section('Deals', Coins, [['/deal-zone', 'Deal Zone'], ['/today-grid', 'Today on Gloceries']]),
      section('Festival & season', PartyPopper, [['/festival-greeting', 'Tab & greeting'], ['/festival-section', 'Products'], ['/festival-layout', 'Sections & layout'], ['/seasonal-section', 'Seasonal']]),
      page('/website-home', 'Website home', LayoutGrid),
    ],
  },
  {
    title: 'Catalogue',
    items: [
      section('Products', Boxes, [['/inventory', 'Products'], ['/inventory-pack-stock', 'Pack stock'], ['/catalogue-items', 'Pending items']]),
      page('/categories', 'Categories', Tag),
      section('Images', ImageIcon, [['/product-images', 'To review'], ['/media', 'Library']]),
    ],
  },
  {
    title: 'Network',
    items: [
      page('/stores', 'Stores', Store),
      page('/riders', 'Riders', Bike),
      page('/zones', 'Zones', Map),
    ],
  },
  {
    title: 'Customers',
    items: [
      page('/customers', 'Customers', Users),
      page('/reviews', 'Store reviews', Star),
      section('Support', Ticket, [['/support', 'Support'], ['/customer-deletions', 'Account deletions']]),
      page('/product-requests', 'Product requests', PackageSearch),
      page('/pending-carts', 'Pending carts', AlarmClock),
    ],
  },
  {
    title: 'Marketing',
    items: [
      page('/promotions', 'SMS & email campaigns', Megaphone),
      page('/promo-codes', 'Discount codes', Ticket),
      page('/affiliates', 'Affiliates', Users),
      page('/referrals', 'Referrals', Gift),
      section('Messages', Bell, [['/notifications', 'Templates'], ['/push-outbox', 'Push log']]),
    ],
  },
  {
    title: 'Finance',
    items: [
      page('/revenue', 'Revenue', Banknote),
      section('Payments', CreditCard, [['/payments', 'Payments'], ['/stuck-payments', 'Stuck checkouts'], ['/cash-on-delivery', 'Cash on delivery']]),
      section('Payouts', Wallet, [['/store-payouts', 'Store'], ['/payouts', 'Rider'], ['/rider-earnings', 'Rider earnings']]),
      section('Refunds & failures', RotateCcw, [['/refunds', 'Refunds'], ['/failed-deliveries', 'Failed deliveries']]),
    ],
  },
  {
    title: 'Settings',
    items: [
      page('/settings', 'Delivery & fees', Truck),
      page('/checkout-settings', 'Payments & checkout', CreditCard),
      page('/feature-flags', 'Feature flags', AlarmClock),
      section('App text', FileText, [['/app-content', 'Copy & contacts'], ['/translations', 'Translations']]),
      page('/app-settings', 'App releases', Rocket),
    ],
  },
];

// Flat list for TopNav's "which section am I in" lookup and SidebarSearch.
export const ALL_NAV_ITEMS: NavItem[] = [OVERVIEW_ITEM, ...NAV_GROUPS.flatMap((g) => g.items)];

export const itemHrefs = (item: NavItem): string[] => item.tabs?.map((tab) => tab.href) ?? [item.href];

/** True on the page itself and on its detail pages, not on a page whose name merely starts the same. */
export const isWithin = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export const findNavItem = (pathname: string): NavItem | undefined =>
  ALL_NAV_ITEMS.find((item) => itemHrefs(item).some((href) => isWithin(pathname, href)));

// TopNav's contextual quick action per section — only where a real flow
// exists behind it. Pages that already carry their own create button
// (Stores, Inventory, Promo codes) don't repeat it up here, and sections
// with no admin create flow (riders and orders come from the apps, zones
// have no create API) get no button rather than a dead one.
//   href: navigate (Add store opens the Stores page's Add store form);
//   download: a file link (Revenue's order transactions CSV);
//   form: submits that page's form (Settings).
export interface QuickAction {
  label: string;
  kind: 'add' | 'download' | 'save';
  href?: string;
  form?: string;
}

export const QUICK_ACTIONS: Record<string, QuickAction> = {
  '/overview': { label: 'Add Store', kind: 'add', href: '/stores?new=1' },
  '/revenue': { label: 'Export CSV', kind: 'download', href: '/api/orders?format=csv' },
  '/settings': { label: 'Save Changes', kind: 'save', form: 'settings-form' },
};
