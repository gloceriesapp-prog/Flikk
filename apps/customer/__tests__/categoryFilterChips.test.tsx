import {render,fireEvent} from '@testing-library/react-native';
import {SubCategoryChips} from '../src/screens/category-detail/components/SubCategoryChips';

it('keeps All first and filters the current screen without navigation',async()=>{
 const select=jest.fn();
 const items=[{id:'all',label:'All'},{id:'leafy',label:'Leafy Greens'}];
 const view=await render(<SubCategoryChips items={items} selectedId="all" onSelect={select}/>);
 expect(view.getAllByRole('tab')[0].props.accessibilityState.selected).toBe(true);
 await fireEvent.press(view.getByRole('tab',{name:'Leafy Greens'}));
 expect(select).toHaveBeenCalledWith('leafy');
 await view.rerender(<SubCategoryChips items={items} selectedId="leafy" onSelect={select}/>);
 expect(view.getByRole('tab',{name:'Leafy Greens'}).props.accessibilityState.selected).toBe(true);
 expect(view.getByRole('tab',{name:'All'}).props.accessibilityState.selected).toBe(false);
});
it('keeps a category with no eligible subgroups as one All list',async()=>{
 const view=await render(<SubCategoryChips items={[{id:'all',label:'All'}]} selectedId="all" onSelect={jest.fn()}/>);
 expect(view.getAllByRole('tab')).toHaveLength(1);
 expect(view.queryByText('General')).toBeNull();
});
