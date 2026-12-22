import { render, fireEvent } from '@testing-library/react-native';
import { HomeProductCollectionButton } from '../src/screens/home/components/HomeSectionButton';
import { hasMoreItems } from '../src/screens/home/components/hasMoreItems';
import { parivarProducts } from '../test-fixtures/parivar';
import { SectionHeadingScope } from '../src/screens/home/section-heading/SectionHeadingScope';
import { SectionTitle } from '../src/screens/home/components/SectionTitle';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({copy:{}}) }));
beforeEach(() => mockNavigate.mockClear());
it.each([0,1,6])('hides the collection action when all %s products are already displayed', async count => {
 const products=parivarProducts.slice(0,count);
 const view=await render(<HomeProductCollectionButton label="See all" title="Picks" products={products} preview={products}/>);
 expect(view.queryByRole('button')).toBeNull();
});
it('does not count duplicates or reordering as extra products', () => {
 expect(hasMoreItems([{id:'one'},{id:'two'}],[{id:'two'},{id:'one'},{id:'one'}])).toBe(false);
 expect(hasMoreItems([{id:'one'}],[{id:'one'},{id:'two'}])).toBe(true);
});
it('keeps one grey footer action and opens the full unique collection in preview order', async () => {
 const preview=parivarProducts.slice(0,6);
 const view=await render(<SectionHeadingScope scope="all" id="picks"><SectionTitle>Picks</SectionTitle><HomeProductCollectionButton label="See all" title="Picks" products={[...parivarProducts,parivarProducts[0]]} preview={preview}/></SectionHeadingScope>);
 expect(view.getAllByRole('button', {name:'See all'})).toHaveLength(1);
 expect(view.getByRole('button').props.className).toContain('bg-[#F3F4F6]');
 await fireEvent.press(view.getByRole('button', {name:'See all'}));
 expect(mockNavigate).toHaveBeenCalledWith('HomeSectionCollection', expect.objectContaining({products:parivarProducts}));
});
