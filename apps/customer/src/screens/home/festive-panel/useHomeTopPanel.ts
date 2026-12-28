import { useMemo } from 'react';
import { readFestivePanel } from '../../../../../../packages/home-content/festivePanel.js';
import { useAppConfig } from '../../../api/appConfig';
import { useWelcomeOffer } from '../../../features/welcome-offer/useWelcomeOffer';

// What sits under the category tabs: the welcome gifts while there are gifts
// left, then admin's festive panel. Waits for the offer before choosing, so one
// never flashes before the other.
export function useHomeTopPanel() {
  const { copy } = useAppConfig();
  const panel = useMemo(() => readFestivePanel(copy), [copy]);
  const { data: offer, isPending } = useWelcomeOffer();
  const giftsLeft = !!offer && (offer.showCompletion || offer.status === 'active');
  const showFestive = panel.enabled && (panel.showWhen === 'always' || (!isPending && !giftsLeft));
  return { panel, showFestive, hasPanel: showFestive || giftsLeft };
}
