import { fireEvent, render } from '@testing-library/react-native';
import { CategoryDetailContent } from '../src/screens/category-detail/CategoryDetailScreen';
import { DEFAULT_FILTERS, type ProductFilters } from '../src/screens/category-detail/filters/productFilters';
import type { DetailSubCategory } from '../src/screens/category-detail/types';
const mockCategory = jest.fn();
const mockSubcategory = jest.fn();
let mockSubcategories = [{ id: 'vegetables', label: 'Vegetables', imageUrl: 'https://img/veg' }];
jest.mock('../src/screens/category-detail/useRealCategoryDetail', () => ({
  useRealSubCategories: () => ({ data: mockSubcategories, isPending: false }),
  useCategoryProducts: (id: string, filters: ProductFilters) => mockCategory(id, filters),
  useSubCategoryProducts: (id: string | undefined, filters: ProductFilters) => mockSubcategory(id, filters),
}));
jest.mock('../src/components/ScreenStatusBar', () => ({ ScreenStatusBar: () => null }));
jest.mock('../src/screens/category-detail/components/SubCategorySidebar', () => ({ SubCategorySidebar: ({ items, onSelect }: { items: DetailSubCategory[]; onSelect: (id: string) => void }) => {
  const { View, Pressable, Text } = jest.requireActual('react-native');
  return <View>{items.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.label} onPress={() => onSelect(item.id)}><Text>{item.label}</Text></Pressable>)}</View>;
} }));
jest.mock('../src/screens/category-detail/components/CategoryProductPane', () => ({ CategoryProductPane: ({ filters, onFiltersChange }: { filters: ProductFilters; onFiltersChange: (filters: ProductFilters) => void }) => {
  const { View, Pressable, Text } = jest.requireActual('react-native');
  const defaults = jest.requireActual('../src/screens/category-detail/filters/productFilters').DEFAULT_FILTERS;
  return <View><Text>{filters.dealsOnly ? 'Offers enabled' : 'All inventory'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Reset filters" onPress={() => onFiltersChange({ ...defaults })} /></View>;
} }));
const categoryId = '00000000-0000-4000-8000-000000000071';
const props = { categoryId, label: 'Fruits & Vegetables', onBack: jest.fn(), onSearch: jest.fn() };
beforeEach(() => {
 mockSubcategories = [{ id: 'vegetables', label: 'Vegetables', imageUrl: 'https://img/veg' }];
 mockCategory.mockClear(); mockSubcategory.mockClear();
 mockCategory.mockReturnValue({ data: undefined }); mockSubcategory.mockReturnValue({ data: undefined });
});
it('shows All first and filters within the category instead of navigating', async () => {
 const view = await render(<CategoryDetailContent {...props} />);
 expect(view.getAllByRole('button').find(button => button.props.accessibilityLabel === 'All')).toBeTruthy();
 expect(view.queryByRole('button', { name: 'Top Deals' })).toBeNull();
 await fireEvent.press(view.getByRole('button', { name: 'Vegetables' }));
 expect(mockSubcategory).toHaveBeenLastCalledWith('vegetables', expect.anything());
 expect(props.onSearch).not.toHaveBeenCalled();
 await fireEvent.press(view.getByRole('button', { name: 'All' }));
 expect(mockCategory).toHaveBeenLastCalledWith(categoryId, expect.objectContaining({ dealsOnly: false }));
});
it('opens the actual subcategory and falls back to All when it is removed', async () => {
 const view = await render(<CategoryDetailContent {...props} />);
 await fireEvent.press(view.getByRole('button', { name: 'Vegetables' }));
 expect(mockCategory).toHaveBeenLastCalledWith('', expect.anything());
 expect(mockSubcategory).toHaveBeenLastCalledWith('vegetables', expect.anything());
 mockSubcategories = []; await view.rerender(<CategoryDetailContent {...props} />);
 expect(mockCategory).toHaveBeenLastCalledWith(categoryId, expect.anything());
});
it('resetting filters keeps the selected sidebar group', async () => {
 const view = await render(<CategoryDetailContent {...props} />);
 await fireEvent.press(view.getByRole('button', { name: 'Vegetables' }));
 await fireEvent.press(view.getByRole('button', { name: 'Reset filters' }));
 expect(view.getByText('All inventory')).toBeTruthy();
 expect(mockSubcategory).toHaveBeenLastCalledWith('vegetables', DEFAULT_FILTERS);
});
it('uses the same sidebar for other categories and hides it for a single list', async () => {
 mockSubcategories = [{id:'rice',label:'Rice',imageUrl:'https://img/rice'}];
 const view=await render(<CategoryDetailContent {...props} label="Rice, Atta & Flours" />);
 await fireEvent.press(view.getByRole('button',{name:'Rice'}));
 expect(mockSubcategory).toHaveBeenLastCalledWith('rice',expect.anything());
 mockSubcategories=[];
 await view.rerender(<CategoryDetailContent {...props} label="Rice, Atta & Flours" />);
 expect(view.queryByRole('button',{name:'All'})).toBeNull();
 expect(mockCategory).toHaveBeenLastCalledWith(categoryId,expect.anything());
});
it('preserves the header back and search actions', async () => {
 const onBack = jest.fn(), onSearch = jest.fn();
 const view = await render(<CategoryDetailContent {...props} onBack={onBack} onSearch={onSearch} />);
 expect(view.getByText('Category')).toBeTruthy();
 await fireEvent.press(view.getByLabelText('Go back')); await fireEvent.press(view.getByLabelText('Search products'));
 expect(onBack).toHaveBeenCalledTimes(1); expect(onSearch).toHaveBeenCalledTimes(1);
});
