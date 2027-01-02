import { useMemo } from 'react';
import { readCampaigns } from '../../../../../../packages/home-content/campaignCards.js';
import { useAppConfig } from '../../../api/appConfig';

// Admin -> Welcome block -> Campaign cards.
export function useCampaignCards() {
  const { copy } = useAppConfig();
  return useMemo(() => readCampaigns(copy), [copy]);
}
