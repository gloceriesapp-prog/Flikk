import { fireEvent, render } from '@testing-library/react-native';
import { CartBarCard } from '../src/components/CartBar/CartBarCard';
import type { CartItem } from '../src/store/useCartStore';
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
const items = ['d','c','b','a'].map(id => ({ id, storeId:'store', name:id, price:10, quantity:1,weight:'1 kg' } as CartItem));
it('shows three overlapping previews while displaying the full quantity and opening checkout', async () => {
  const open = jest.fn();
  const view = await render(<CartBarCard width={360} quantity={4} previewItems={items} onPress={open} />);
  expect(view.getAllByTestId(/^cart-preview-/, { includeHiddenElements: true })).toHaveLength(3);
  expect(view.queryByTestId('cart-preview-a', { includeHiddenElements: true })).toBeNull();
  expect(view.getByText('View cart')).toBeTruthy(); expect(view.getByText('4 Items')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', {name:'View cart, 4 items'}));
  expect(open).toHaveBeenCalledTimes(1);
});
it('keeps the cart accessible with only one product and displays the singular count', async () => {
  const view = await render(<CartBarCard width={280} quantity={1} previewItems={[items[0]]} onPress={jest.fn()} />);
  expect(view.getAllByTestId(/^cart-preview-/, { includeHiddenElements: true })).toHaveLength(1);
  expect(view.getByText('1 Item')).toBeTruthy();
});
