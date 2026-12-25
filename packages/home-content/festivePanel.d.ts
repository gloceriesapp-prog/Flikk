import type { SpotlightTargetType } from './spotlightCards.js';

export interface FestiveCard { title: string; imageUrl: string; colour: string; targetType: SpotlightTargetType; targetId: string; targetParentId: string; broken?: boolean }
export interface FestivePanel {
  enabled: boolean;
  showWhen: 'after-welcome' | 'always';
  cardSource: 'categories' | 'custom';
  title: string;
  bannerUrl: string;
  bannerHeight: number;
  cardHeight: number;
  cards: FestiveCard[];
}
export declare const FESTIVE_PREFIX: string;
export declare const FESTIVE_MAX_CARDS: number;
export declare const FESTIVE_TITLE_MAX: number;
export declare const FESTIVE_CARD_TITLE_MAX: number;
export declare const FESTIVE_HEIGHTS: Readonly<Record<'bannerHeight' | 'cardHeight', [number, number, number]>>;
export declare function readFestivePanel(copy?: Record<string, string> | null): FestivePanel;
export declare function writeFestivePanelToCopy(baseCopy: Record<string, unknown> | null | undefined, input: unknown): { copy: Record<string, string>; panel: FestivePanel };
