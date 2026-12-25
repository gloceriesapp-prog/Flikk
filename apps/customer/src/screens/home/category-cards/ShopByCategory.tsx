import { useHomeTopPanel } from '../festive-panel/useHomeTopPanel';
import { CategoryCardRow } from './CategoryCardRow';

// The category row under the header. The festive panel holds it when it is
// showing with shop categories, so it never appears twice.
export function ShopByCategory() {
  const { panel, showFestive } = useHomeTopPanel();
  return showFestive && panel.cardSource === 'categories' ? null : <CategoryCardRow />;
}
