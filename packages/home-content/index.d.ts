export type BandTheme = 'leafy' | 'cool' | 'localFav' | 'season' | 'vGreens' | 'vRoots' | 'nati' | 'catch' | 'eggs';
export interface BandPalette { top: string; bottom: string; title: string; sub: string; accent: string }
export const BAND_THEMES: Readonly<Record<BandTheme, BandPalette>>;
export const BAND_THEME_NAMES: Readonly<Record<BandTheme, string>>;
export interface ResolvedSectionStyle {
  section: HomeContentSection; style: 'plain' | 'band'; reason?: string; count?: number;
  showViewAll: boolean; gridGroup?: string; columns?: 2;
}
export function sectionDesign(section: HomeContentSection): HomeContentSection;
export function resolveSectionStyles(sections: HomeContentSection[], counts?: Record<string, number | undefined>): ResolvedSectionStyle[];
export function orderSectionProducts<T extends { is_in_stock?: boolean; isAvailable?: boolean; stock_status?: string; stock_quantity?: number | null }>(products: T[]): T[];
export function createPremiumSections(tab: 'fresh' | 'meat'): HomeContentSection[];
export function addMissingPremiumSections(document: HomeContentDocument, tab: 'fresh' | 'meat'): HomeContentDocument;
export type BuiltinHomeContentKey = 'grocery' | 'fresh' | 'regional' | 'festivals' | 'meat';
export type HomeContentKey = BuiltinHomeContentKey | `custom-${string}`;
export function isHomeContentKey(value: unknown): value is HomeContentKey;
export function customContentKey(homeTabId: string): HomeContentKey;
export function createCustomContent(title: string, enabled?: boolean): HomeContentDocument;
export type SectionKind =
  'products' | 'categories' | 'brands' | 'stores' | 'banner' | 'hero' | 'festival' | 'footer';
export type CategoryCardStyle = 'standard' | 'photo';
export function categoryCardStyle(section: HomeContentSection, tabKey?: HomeContentKey): CategoryCardStyle;
export interface ContentSelection {
  mode: 'automatic' | 'manual';
  productIds: string[];
  categoryIds: string[];
  storeIds: string[];
  includeTerms: string[];
  excludeTerms: string[];
  discountedOnly: boolean;
}
export interface HomeContentItem {
  id: string;
  title: string;
  enabled: boolean;
  imageUrl: string;
  backgroundColor: string;
  description: string;
  origin: string;
  selection: ContentSelection;
}
export type FreshPlacement = 'intro' | 'everyday' | 'fruits' | 'village' | 'both';
export type FreshChoice = 'everyday' | 'fruits' | 'village';
// fruits is optional: titles saved before the third choice existed lack it.
export interface FreshTabs { everyday: string; fruits?: string; village: string }
export type FreshTabImages = Partial<Record<FreshChoice, string>>;
export const FRESH_CHOICES: readonly FreshChoice[];
export const DEFAULT_FRESH_TABS: Required<FreshTabs>;
export function freshTabTitle(tabs: FreshTabs | undefined, choice: FreshChoice): string;
export function freshSectionPlacement(section: HomeContentSection, sections: HomeContentSection[]): FreshPlacement;
export interface HomeContentSection {
  style?: 'plain' | 'band';
  bandTheme?: BandTheme;
  textColor?: string;
  // Band "View All" button fill; white when unset.
  viewAllColor?: string;
  freshPlacement?: FreshPlacement;
  id: string;
  kind: SectionKind;
  title: string;
  subtitle: string;
  enabled: boolean;
  layout: 'horizontal' | 'grid';
  categoryCardStyle?: CategoryCardStyle;
  columns: 2 | 3 | 4;
  limit: number;
  backgroundColor: string;
  imageUrl: string;
  imageAspectRatio: number;
  imageFade: boolean;
  showProductImages?: boolean;
  buttonEnabled: boolean;
  buttonLabel: string;
  hideWhenEmpty: boolean;
  selection: ContentSelection;
  items: HomeContentItem[];
}
export interface HomeContentDocument {
  freshTabs?: FreshTabs;
  freshTabImages?: FreshTabImages;
  schemaVersion: 1;
  tabTitle: string;
  headerImageUrl?: string;
  enabled: boolean;
  sections: HomeContentSection[];
}
export interface HomeContentRecord {
  sectionDesigns?: Record<string, { style?: 'plain' | 'band'; bandTheme?: BandTheme; textColor?: string; viewAllColor?: string }>;
  freshTabs?: FreshTabs;
  freshTabImages?: FreshTabImages;
  freshSectionPlacements?: Record<string, FreshPlacement>;
  productImagesHiddenSectionIds?: string[];
  categoryCardStyles?: Record<string, CategoryCardStyle>;
  tabKey: HomeContentKey;
  homeTabId: string | null;
  revision: number;
  /** Public response artwork, outside the legacy strict content document. */
  headerImageUrl?: string;
  updatedAt: string;
  content: HomeContentDocument;
}
export const TAB_KEYS: readonly BuiltinHomeContentKey[];
export const SECTION_KINDS: readonly SectionKind[];
export const DEFAULT_CONTENT: Record<BuiltinHomeContentKey, HomeContentDocument>;
export function createSection(kind: SectionKind, id: string, title?: string): HomeContentSection;
export function createItem(id: string, title?: string): HomeContentItem;
export function validateContent(value: unknown): HomeContentDocument;
export function tabKeyForName(name: string): HomeContentKey | undefined;
export function referencedIds(content: HomeContentDocument): {
  productIds: string[];
  categoryIds: string[];
  storeIds: string[];
};
export function selectContentProducts<
  T extends {
    id: string;
    name: string;
    category: string;
    sub_category_id?: string | null;
    quick_tab_key?: string | null;
    store_id: string;
    price: number;
    original_price: number | null;
  },
>(products: T[], selection: ContentSelection, limit?: number): T[];

export function createFestivalSections(): HomeContentSection[];
export function addMissingFestivalSections(content: HomeContentDocument): HomeContentDocument;

export function hasContentSelection(rule: ContentSelection): boolean;

export const CHRISTMAS_CARDS_ID: 'christmas-featured-cards';
export function createChristmasCardsSection(): HomeContentSection;
export function withChristmasCards(sections: HomeContentSection[]): HomeContentSection[];
