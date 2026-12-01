import { useCallback, useLayoutEffect, useRef } from 'react';
import type { ViewToken } from 'react-native';
import type { Product } from '../../screens/home/products/types';
import { useImageLookahead } from './useImageLookahead';

const covers = (product: Product) => [product.imageUrls?.[0] ?? product.imageUrl];

// Shared by long, recycled product grids. Request one page near the visible
// frontier, not repeatedly on scroll events or every fetching-state render.
export function useProductListLoading(products: Product[], columns: number, loadMore?: () => void) {
  const images = useImageLookahead(products, covers, columns * 3, columns * 4);
  const current = useRef({ products, columns, loadMore });
  const requested = useRef('');
  useLayoutEffect(() => { current.current = { products, columns, loadMore }; }, [products, columns, loadMore]);
  const imageViewability = images.onViewableItemsChanged;
  const onViewableItemsChanged = useCallback((event: { viewableItems: ViewToken[] }) => {
    imageViewability(event);
    const visible = event.viewableItems.filter(token => token.isViewable && token.index != null);
    if (!visible.length) return;
    const { products: rows, columns: count, loadMore: next } = current.current;
    if (!next || !rows.length) return;
    const last = Math.max(...visible.map(token => token.index!));
    const buffer = Math.max(count * 3, visible.length * 2);
    const frontier = `${rows[0]?.id}:${rows.at(-1)?.id}:${rows.length}`;
    if (last >= rows.length - buffer && requested.current !== frontier) {
      requested.current = frontier;
      next();
    }
  }, [imageViewability]);
  return { ...images, onViewableItemsChanged };
}
