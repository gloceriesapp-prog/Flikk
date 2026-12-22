import {addToCart} from '../src/store/addToCart';
import { fireEvent, render, within } from '@testing-library/react-native';
import { TopFiveSection } from '../src/screens/home/sweets/top-five/TopFiveSection';
import { SweetsCatalogueContext } from '../src/screens/home/sweets/catalogue/SweetsCatalogue';
import {parivarProducts} from '../test-fixtures/parivar';
jest.mock('../src/store/addToCart',()=>({addToCart:jest.fn()}));
const screen=()=> <SweetsCatalogueContext.Provider value={parivarProducts}><TopFiveSection /></SweetsCatalogueContext.Provider>;
it('keeps five ranked cards, white background and signature artwork with real products', async()=>{
 const view=await render(screen());
 expect(view.getByTestId('sweets-top-five').props.style.backgroundColor).toBe('#FFFFFF');
 expect(view.getAllByTestId(/^top-sweet-rank-/)).toHaveLength(5);
 expect(view.getByText('SIGNATURE')).toBeTruthy();
 expect(view.queryByText(/Sample collection/)).toBeNull();
 for(const button of view.getAllByRole('button',{name:'Currently unavailable'}))expect(button).toBeDisabled();
 expect(view.queryByText('Unavailable')).toBeNull();
 expect(view.getAllByText('ADD')).toHaveLength(5);
});
it('shows the real 1 kg price and unit price without offering nonexistent 500 g packs',async()=>{
 const view=await render(screen()),first=within(view.getByTestId('mysore'));
 expect(first.getByText('₹820')).toBeTruthy();expect(first.getByText('₹82/100g')).toBeTruthy();
 expect(view.queryByRole('radio',{name:'Special Mysore Pak, 500 grams'})).toBeNull();
 expect(view.getByRole('radio',{name:'Special Mysore Pak, 1000 grams'})).toBeTruthy();
});
it('does not invent ranked products without inventory',async()=>{
 const view=await render(<TopFiveSection />);expect(view.queryAllByTestId(/^top-sweet-rank-/)).toHaveLength(0);
});

it('adds the real product, store, pack and catalogue price when stock is available',async()=>{
 const product={...parivarProducts[0],isAvailable:true,availableQuantity:2};
 const view=await render(<SweetsCatalogueContext.Provider value={[product]}><TopFiveSection /></SweetsCatalogueContext.Provider>);
 await fireEvent.press(view.getByRole('button',{name:'Add to cart'}));
 expect(addToCart).toHaveBeenCalledWith(expect.objectContaining({productId:'mysore',variantId:'pack-mysore',storeId:'shop',price:820,weight:'1 kg'}));
});
