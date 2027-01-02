import type { SpotlightTargetType } from './spotlightCards.js';

export interface CampaignTarget { targetType: SpotlightTargetType; targetId: string; targetParentId: string; broken?: boolean }
export interface CampaignTile extends CampaignTarget { title: string; imageUrl: string }
export interface CampaignCard extends CampaignTarget {
  headerImageUrl: string;
  headerColor: string;
  cardColor: string;
  textColor: string;
  footer: string;
  tiles: CampaignTile[];
}
export interface Campaigns { enabled: boolean; showWhen: 'after-welcome' | 'always'; seconds: number; cards: CampaignCard[] }
export declare const CAMPAIGN_PREFIX: string;
export declare const CAMPAIGN_MAX_CARDS: number;
export declare const CAMPAIGN_TILE_COUNTS: readonly number[];
export declare const CAMPAIGN_TILE_TITLE_MAX: number;
export declare const CAMPAIGN_FOOTER_MAX: number;
export declare const CAMPAIGN_SECONDS: Readonly<[number, number, number]>;
export declare const CAMPAIGN_COLOURS: Readonly<{ headerColor: string; cardColor: string; textColor: string }>;
export declare function isLightColour(hex: string): boolean;
export declare function readCampaigns(copy?: Record<string, string> | null): Campaigns;
export declare function writeCampaignsToCopy(baseCopy: Record<string, unknown> | null | undefined, input: unknown): { copy: Record<string, string>; campaigns: Campaigns };
