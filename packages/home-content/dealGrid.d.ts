import type { SpotlightTargetType } from './spotlightCards.js';

export type WelcomeStyle = 'default' | 'campaigns' | 'grid' | 'none';
export interface DealTile { badgeLead: string; badge: string; title: string; imageUrl: string; targetType: SpotlightTargetType; targetId: string; targetParentId: string; broken?: boolean }
export interface DealProduct { id: string; name: string }
export interface DealGrid {
  showWhen: 'after-welcome' | 'always';
  /** Top of the fade; empty = made from headerColor. */
  fadeColor: string;
  headerColor: string;
  backgroundColor: string;
  cardColor: string;
  textColor: string;
  bannerImages: string[];
  tallTitle: string;
  products: DealProduct[];
  tiles: DealTile[];
  ready: boolean;
}
export declare const WELCOME_STYLE_KEY: string;
export declare const WELCOME_STYLES: readonly WelcomeStyle[];
export declare const DEAL_PREFIX: string;
export declare const DEAL_TILES: number;
export declare const DEAL_MAX_PRODUCTS: number;
export declare const DEAL_MAX_BANNERS: number;
export declare const DEAL_TITLE_MAX: number;
export declare const DEAL_TILE_TITLE_MAX: number;
export declare const DEAL_BADGE_MAX: number;
export declare const DEAL_COLOURS: Readonly<{ headerColor: string; backgroundColor: string; cardColor: string; textColor: string }>;
export declare function shade(hex: string, amount: number): string;
export declare function dealFade(grid: Pick<DealGrid, 'fadeColor' | 'headerColor'>): string;
export declare function readWelcomeStyle(copy?: Record<string, string> | null): WelcomeStyle;
export declare function readDealGrid(copy?: Record<string, string> | null): DealGrid;
export declare function writeDealGridToCopy(baseCopy: Record<string, unknown> | null | undefined, input: unknown, style: unknown): { copy: Record<string, string>; grid: DealGrid };
