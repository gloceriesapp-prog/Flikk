import { useCallback, useMemo } from 'react';
import { useAppConfig } from '../../../api/appConfig';
import { useCategorySections } from '../../../components/CategorySections/useCategorySections';
import { resolveSpotlightCardItems, type CategoryCardItem } from './categoryCards';
import { useOpenTarget } from './useOpenTarget';

const target = (item: CategoryCardItem) => ({ targetType: item.targetType, targetId: item.targetId, targetParentId: item.targetParentId, label: item.targetLabel || item.name });

// The cards of Home's category row and what tapping one does. A card whose tab
// or product list has nothing to open is not shown.
export function useCategoryCards() {
  const { copy } = useAppConfig();
  const { data } = useCategorySections();
  const { open, canOpen } = useOpenTarget();
  const items = useMemo(() => resolveSpotlightCardItems(copy, data).filter((item) => canOpen(target(item))), [copy, data, canOpen]);
  const press = useCallback((item: CategoryCardItem) => open(target(item)), [open]);
  return { items, press };
}
