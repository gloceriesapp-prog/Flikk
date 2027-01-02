import { useMemo } from 'react';
import { readFestivePanel } from '../../../../../../packages/home-content/festivePanel.js';
import { isHomeBlockHidden } from '../../../../../../packages/home-content/homeBlocks.js';
import { useCampaignCards } from '../campaign-cards/useCampaignCards';
import { useDealGrid } from '../deal-grid/useDealGrid';
import { useHomeSections } from '../useHomeSections';
import { useAppConfig } from '../../../api/appConfig';
import { useWelcomeOffer } from '../../../features/welcome-offer/useWelcomeOffer';

// What sits under the category tabs, as chosen in Admin -> Welcome block: the
// campaign cards, the deal grid, nothing, or the welcome gifts while there are
// gifts left and then the festive panel. Waits for the offer before choosing, so one
// never flashes before the other.
export function useHomeTopPanel() {
  const { copy } = useAppConfig();
  const panel = useMemo(() => readFestivePanel(copy), [copy]);
  const campaigns = useCampaignCards();
  const { data: offer, isPending } = useWelcomeOffer();
  // Admin -> What's on Home can hide this whole block.
  const { data: sections } = useHomeSections();
  const { style, grid } = useDealGrid();
  const hidden = style === 'none' || isHomeBlockHidden(sections, 'welcome-gifts');
  const giftsLeft = !!offer && (offer.showCompletion || offer.status === 'active');
  const due = (when: 'always' | 'after-welcome') => when === 'always' || (!isPending && !giftsLeft);
  const showCampaigns = !hidden && style === 'campaigns' && campaigns.enabled && due(campaigns.showWhen);
  const showGrid = !hidden && style === 'grid' && grid.ready && due(grid.showWhen);
  const showFestive = !hidden && style === 'default' && panel.enabled && due(panel.showWhen);
  return {
    panel, campaigns, grid, showCampaigns, showGrid, showFestive, hidden,
    hasPanel: !hidden && (showCampaigns || showGrid || showFestive || giftsLeft),
  };
}
