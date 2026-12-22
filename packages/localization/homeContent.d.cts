import type { HomeContentRecord } from '../home-content/index.js';
export function homeContentSources(
  records: readonly { tabKey: string; content: unknown }[],
): { id: string; source: Record<string, string> }[];
export function localizeHomeContent(
  records: HomeContentRecord[],
  resolve: (id: string, field: string, source: string) => string,
): HomeContentRecord[];
