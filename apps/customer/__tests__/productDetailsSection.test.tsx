import { fireEvent, render } from '@testing-library/react-native';
import { ProductDetailsSection } from '../src/components/ProductDetailSheet/ProductDetailsSection';
import { mapApiProduct } from '../src/api/products';

const nutrition = { basis: 'Per 100 g', rows: [{ label: 'Energy', value: '23 kcal' }] };
const sellerDetails = { name: 'Test shop', fssaiNumber: '12345678901234', address: 'Main road, Udupi' };

it('is closed first, then shows nutrition with Store details behind its own row', async () => {
  const view = await render(<ProductDetailsSection product={{ nutrition, sellerDetails }} />);
  expect(view.queryByText('23 kcal')).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'View all product details' }));
  expect(view.getByText('23 kcal')).toBeTruthy();
  expect(view.getByText('Per 100 g')).toBeTruthy();
  expect(view.queryByText(/Test shop/)).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Store details' }));
  expect(view.getByText('Store name: Test shop')).toBeTruthy();
  expect(view.getByText('FSSAI licence: 12345678901234')).toBeTruthy();
  expect(view.getByText('Address: Main road, Udupi')).toBeTruthy();
});

it('shows ingredients as typed, also for a product with no nutrition table', async () => {
  const view = await render(<ProductDetailsSection product={{ ingredients: 'Wheat flour, salt' }} />);
  await fireEvent.press(view.getByLabelText('View all product details'));
  expect(view.getByText('Ingredients')).toBeTruthy();
  expect(view.getByText('Wheat flour, salt')).toBeTruthy();
});

it('leaves out what is not on file', async () => {
  const view = await render(<ProductDetailsSection product={{ sellerDetails: { name: 'Test shop', address: '' } }} />);
  await fireEvent.press(view.getByRole('button', { name: 'View all product details' }));
  expect(view.queryByRole('button', { name: 'Product details' })).toBeNull();
  expect(view.getByText('Store name: Test shop')).toBeTruthy();
  expect(view.queryByText(/FSSAI|Address/)).toBeNull();
});

it('is hidden when there is nothing to show', async () => {
  const view = await render(<ProductDetailsSection product={{}} />);
  expect(view.queryByText('View all product details')).toBeNull();
});

it('maps only complete nutrition rows and a store without FSSAI', () => {
  const row = { id: 'p', name: 'Milk', price: 10, unit: '500 ml', category: 'Dairy', store_id: 's', product_variants: [], stock_status: 'in_stock',
    stores: { name: 'Test shop', fssai_number: null, address_line: 'Main road', city: 'Udupi', photo_url: null } };
  const product = mapApiProduct({ ...row, nutrition: { basis: 'Per 100 ml', rows: [{ label: 'Protein', value: '3 g' }, { label: 'Fat', value: '' }] } } as never);
  expect(product.nutrition).toEqual({ basis: 'Per 100 ml', rows: [{ label: 'Protein', value: '3 g' }] });
  expect(product.sellerDetails).toEqual({ name: 'Test shop', fssaiNumber: undefined, address: 'Main road, Udupi' });
  expect(mapApiProduct(row as never).nutrition).toBeUndefined();
});
