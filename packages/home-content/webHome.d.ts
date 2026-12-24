export type WebBlockType = 'banner' | 'categories' | 'deals' | 'categoryRails' | 'category' | 'values' | 'app';
export type WebDevice = 'desktop' | 'mobile';

export interface WebBlock {
  id: string;
  type: WebBlockType;
  visible: boolean;
  /** deals, category, banner */
  title?: string;
  /** category */
  categoryId?: string;
  /** banner */
  eyebrow?: string;
  subtitle?: string;
  buttonLabel?: string;
  link?: string;
  imageUrl?: string;
  bg?: string;
}

export interface WebHome {
  version: 1;
  categoryBg: string;
  mobileAppStrip: boolean;
  desktop: WebBlock[];
  mobile: WebBlock[];
}

export const WEB_BLOCK_TYPES: readonly WebBlockType[];
export const WEB_DEVICES: readonly WebDevice[];
export const MAX_WEB_BLOCKS: number;
export const DEFAULT_CATEGORY_BG: string;
export const DEFAULT_BANNER: Readonly<{ eyebrow: string; title: string; subtitle: string; buttonLabel: string; link: string; imageUrl: string; bg: string }>;
export function defaultWebHome(): WebHome;
export function validateWebHome(input: unknown): WebHome;
export function readWebHome(input: unknown): WebHome;
