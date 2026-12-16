import { fireEvent, render } from '@testing-library/react-native';
import { CategoryFilterBar } from '../src/screens/category-detail/filters/CategoryFilterBar';
import { DEFAULT_FILTERS } from '../src/screens/category-detail/filters/productFilters';
import { SubCategorySidebarItem } from '../src/screens/category-detail/components/SubCategorySidebarItem';
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
it('opens the real sort and complete filter panels', async () => {
 const onOpen = jest.fn(); const view = await render(<CategoryFilterBar filters={DEFAULT_FILTERS} onOpen={onOpen} />);
 await fireEvent.press(view.getByLabelText('Sort products')); expect(onOpen).toHaveBeenLastCalledWith('sort');
 await fireEvent.press(view.getByLabelText('Product filters')); expect(onOpen).toHaveBeenLastCalledWith('all');
 await view.rerender(<CategoryFilterBar filters={{ ...DEFAULT_FILTERS, sort: 'price-low', dealsOnly: true }} onOpen={onOpen} />);
 expect(view.getByLabelText('Product filters, 1 active')).toBeTruthy();
 expect(view.getByLabelText('Sort products').props.accessibilityState).toMatchObject({ selected: true });
});
it('keeps an empty sidebar label visible without opening an empty product list',async()=>{
 const onPress=jest.fn();const view=await render(<SubCategorySidebarItem subCategory={{id:'bread',label:'Bread',itemCount:0}} isSelected={false} onPress={onPress}/>);
 expect(view.getByRole('button',{name:'Bread'}).props.accessibilityState.disabled).toBe(true);
 await fireEvent.press(view.getByRole('button',{name:'Bread'}));expect(onPress).not.toHaveBeenCalled();
});
it('makes the selected subcategory identifiable and keeps its image separate from its label', async () => {
 const onPress = jest.fn(); const view = await render(<SubCategorySidebarItem subCategory={{ id: 'veg', label: 'Vegetables', imageUrl: 'https://img/veg' }} isSelected onPress={onPress} />);
 expect(view.getByRole('button', { name: 'Vegetables' }).props.accessibilityState).toMatchObject({ selected: true });
 await fireEvent.press(view.getByRole('button', { name: 'Vegetables' })); expect(onPress).toHaveBeenCalledTimes(1);
});
