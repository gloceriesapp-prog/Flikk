import type { RemoteHomeTab } from '../data/useHomeTabs';

// Compare destinations rather than object identity: an Admin/cache refresh
// of the same tab must not flash a switching placeholder.
export function homeBrowseDestination({ activeTab, sweets, udupi, tileView }: {
  activeTab?: Pick<RemoteHomeTab, 'id'>;
  sweets: boolean;
  udupi: boolean;
  tileView?: string;
}) {
  // A header tile with its own view (app-tiles/) replaces the tab content.
  if (tileView) return `tile:${tileView}`;
  if (udupi) return 'udupi';
  if (activeTab) return `tab:${activeTab.id}`;
  return sweets ? 'sweets' : 'all';
}
