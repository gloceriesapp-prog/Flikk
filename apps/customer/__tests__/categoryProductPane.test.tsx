import { fireEvent, render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { CategoryProductPane } from '../src/screens/category-detail/components/CategoryProductPane';
import { DEFAULT_FILTERS } from '../src/screens/category-detail/filters/productFilters';
import type { Product } from '../src/screens/home/products/types';
jest.mock('../src/components/media/useProductListLoading', () => ({ useProductListLoading: () => ({ visibleIndices: new Set([0]), onViewableItemsChanged: jest.fn(), viewabilityConfig: {} }) }));
jest.mock('../src/screens/category-detail/filters/CategoryFilterSheet', () => ({ CategoryFilterSheet: () => null }));
jest.mock('../src/screens/home/groceries/components/GroceryProductTile', () => ({ GroceryProductTile: ({ imageAction }: { imageAction: string }) => {
 const { Text } = jest.requireActual('react-native'); return <Text>{`Image action: ${imageAction}`}</Text>;
} }));
jest.mock('@shopify/flash-list', () => ({ FlashList: ({ data, renderItem, ListFooterComponent }: { data: Product[]; renderItem: (input: { item: Product; index: number }) => ReactNode; ListFooterComponent: ReactNode }) => {
 const { View } = jest.requireActual('react-native'); return <View>{data.map((item, index) => <View key={item.id}>{renderItem({ item, index })}</View>)}{ListFooterComponent}</View>;
} }));
const product: Product = { id: 'milk', name: 'Milk', localName: '', weight: '1 L', price: 50, rating: 0, ratingCount: '', imageSeed: 'milk' };
it('keeps the loaded grid visible and exposes a retry for failed pagination', async () => {
 const onRetryMore = jest.fn();
 const view = await render(<CategoryProductPane products={[product]} isLoading={false} isError={false} onRetry={jest.fn()} previewOnly={false} filters={DEFAULT_FILTERS} onFiltersChange={jest.fn()} loadMoreError onRetryMore={onRetryMore} />);
 expect(view.getByText('Image action: add')).toBeTruthy();
 await fireEvent.press(view.getByLabelText('Retry loading more products'));
 expect(onRetryMore).toHaveBeenCalledTimes(1);
});
