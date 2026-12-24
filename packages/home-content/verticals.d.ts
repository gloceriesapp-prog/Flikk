export type VerticalId = 'glo-now' | 'meat' | 'puja' | 'preorder' | 'send';
export type VerticalNavMode = 'shop' | 'schedule' | 'send';
export type VerticalNavIcon = 'home' | 'categories' | 'deal-zone' | 'calendar' | 'task' | 'account' | 'package';
export type VerticalSlaMode = 'eta' | 'slot' | 'badge';

export interface VerticalHours {
  opensMinute: number;
  closesMinute: number;
}

export interface VerticalNavTab {
  id: string;
  label: string;
  icon: VerticalNavIcon;
}

export interface VerticalConfig {
  id: VerticalId;
  enabled: boolean;
  order: number;
  label: string;
  shortLabel: string;
  palette: {
    header: string;
    pageHeader: string | null;
    card: string;
    accent: string;
    ink: string;
    selected: readonly [string, string];
    pillInk: string | null;
  };
  hero: {
    kicker: string | null;
    title: string | null;
    accentTitle: string | null;
    body: string | null;
    badge: string | null;
  };
  categories: {
    showQuickTabs: boolean;
    linkedContentKey: string | null;
    showSearch: boolean;
  };
  hours: VerticalHours | null;
  sla: {
    mode: VerticalSlaMode;
    label: string | null;
    statusText: string | null;
  };
  nav: {
    mode: VerticalNavMode;
    homeTab: string | null;
    callToOrder: boolean;
    cart: boolean;
    tabs: VerticalNavTab[];
  };
}

export interface VerticalsResponse {
  verticals: VerticalConfig[];
  platformHours: VerticalHours;
}

export const VERTICAL_IDS: readonly VerticalId[];
export const NAV_MODE_IDS: readonly VerticalNavMode[];
export const NAV_ICON_IDS: readonly VerticalNavIcon[];
export const SLA_MODES: readonly VerticalSlaMode[];
export const VERTICALS_COPY_KEY: 'home.verticals';
export const DEFAULT_VERTICALS: VerticalConfig[];

export function normalizeVerticals(input: unknown): VerticalConfig[];
export function findVertical(verticals: readonly VerticalConfig[], id: VerticalId): VerticalConfig;
export function istMinuteOfDay(nowMs?: number): number;
export function isVerticalOpen(
  vertical: Pick<VerticalConfig, 'hours'> | null | undefined,
  platformHours: VerticalHours | null | undefined,
  nowMs?: number,
): boolean;
