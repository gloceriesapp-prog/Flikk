import { WelcomeGiftsSection } from '../welcome-gifts/WelcomeGiftsSection';
import { FestivePanel } from './FestivePanel';
import { useHomeTopPanel } from './useHomeTopPanel';

export function HomeTopPanel() {
  const { panel, showFestive } = useHomeTopPanel();
  return showFestive ? <FestivePanel panel={panel} /> : <WelcomeGiftsSection />;
}
