import { useMemo } from 'react';
import { readDealGrid, readWelcomeStyle } from '../../../../../../packages/home-content/dealGrid.js';
import { useAppConfig } from '../../../api/appConfig';

// Admin -> Welcome block: what sits under the categories, and the grid itself.
export function useDealGrid() {
  const { copy } = useAppConfig();
  return useMemo(() => ({ style: readWelcomeStyle(copy), grid: readDealGrid(copy) }), [copy]);
}
