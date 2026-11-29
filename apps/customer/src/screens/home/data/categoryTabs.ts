// Home's top tab row. All is permanent; every other tab comes from admin
// data (/home-tabs + Home Tab Content). The header adds a Sweets fallback
// when no managed Sweets tab exists; Pre-order is reached from the bottom bar.

import {
  Bread01Icon,
  Calendar03Icon,
  CarrotIcon,
  FishIcon,
  KitchenUtensilsIcon,
  ShoppingBasket01Icon,
  ShoppingCart01Icon,
  Store03Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react-native';
import type { RemoteHomeTab } from './useHomeTabs';

export interface Category {
  id: string;
  label: string;
  icon: IconSvgElement;
}

export const ALL_TAB: Category = { id: 'all', label: 'All', icon: ShoppingBasket01Icon };
// Booking destination identity; Pre-order is reached from bottom navigation.
export const PREORDER_TAB: Category = { id: 'preorder', label: 'Pre-order', icon: Calendar03Icon };
export const SWEETS_TAB: Category = { id: 'builtin-sweets', label: 'Sweets', icon: Bread01Icon };

// Prefer the admin's real Sweets tab; never duplicate it with the fallback.
export function buildHeaderCategories(tabs: RemoteHomeTab[]): Category[] {
  const visible = tabs.filter(tab => tab.id !== PREORDER_TAB.id && ![tab.name, tab.label].some(name => /^pre[ -]?orders?$/i.test(name?.trim() ?? '')));
  const categories = buildHomeCategories(visible);
  return visible.some(tab => [tab.name, tab.label].some(name => /^sweets$/i.test(name?.trim() ?? ''))) ? categories : [...categories, SWEETS_TAB];
}

// Tab labels are the admin's own home_tabs.name (Home Categories screen) —
// no hardcoded renames here, so what admin types is what customers see.
// The festival tab carries the admin tab title as its label (festival/data.ts).
export function homeTabLabel(name: string): string {
  return name;
}

// Real tabs carry no icon of their own (title-only by admin design — see
// home-categories/page.tsx's own note on why). A handful of well-known
// names still get their old icon for continuity; anything else falls back
// to a generic one.
const ICON_BY_TAB_NAME: Record<string, IconSvgElement> = {
  groceries: ShoppingCart01Icon,
  fresh: CarrotIcon,
  'meat & fish': FishIcon,
  meat: FishIcon,
  bakery: Bread01Icon,
  regional: Store03Icon,
  household: KitchenUtensilsIcon,
};

export function iconForTabName(name: string): IconSvgElement {
  return ICON_BY_TAB_NAME[name.trim().toLowerCase()] ?? ShoppingBasket01Icon;
}

// Show the header tab switcher only when the admin has published at least one
// real tab (useHomeTabs already resolves these — managed content and the
// festival tab appear here only while enabled). With none, the switcher would
// be a lone "All" capsule with nothing to switch to, so Home stays All-only.
export function shouldShowTabs(tabs: RemoteHomeTab[]): boolean {
  return tabs.length > 0;
}

// Header tabs and in-feed shortcuts must share IDs, labels, icons and
// visibility, including admin-managed categories and festival fallbacks.
export function buildHomeCategories(tabs: RemoteHomeTab[]): Category[] {
  return [ALL_TAB, ...tabs.map((tab) => ({
    id: tab.id,
    label: tab.label ?? homeTabLabel(tab.name),
    icon: iconForTabName(tab.contentKey === 'grocery' ? 'groceries' : tab.contentKey ?? tab.name),
  }))];
}
