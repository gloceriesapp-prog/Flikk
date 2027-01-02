import { CampaignCarousel } from '../campaign-cards/CampaignCarousel';
import { DealGrid } from '../deal-grid/DealGrid';
import { WelcomeGiftsSection } from '../welcome-gifts/WelcomeGiftsSection';
import { FestivePanel } from './FestivePanel';
import { useHomeTopPanel } from './useHomeTopPanel';

export function HomeTopPanel() {
  const { panel, campaigns, grid, showCampaigns, showGrid, showFestive, hidden } = useHomeTopPanel();
  if (hidden) return null;
  if (showCampaigns) return <CampaignCarousel campaigns={campaigns} />;
  if (showGrid) return <DealGrid grid={grid} />;
  return showFestive ? <FestivePanel panel={panel} /> : <WelcomeGiftsSection />;
}
