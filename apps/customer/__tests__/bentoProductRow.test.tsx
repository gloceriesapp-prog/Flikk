import { fireEvent, render } from '@testing-library/react-native';
import { BentoProductRow } from '../src/screens/home/today-grid/carousel/BentoProductRow';
import type { Product } from '../src/screens/home/products/types';
const mockAdd = jest.fn();
jest.mock('../src/store/addToCart', () => ({ addToCart: (...args: unknown[]) => mockAdd(...args) }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/store/useCartStore', () => ({ useCartStore: (select: (s: unknown) => unknown) => select({ items: [] }) }));
jest.mock('../src/components/ProductDetailSheet/ProductDetailSheet', () => ({ ProductDetailSheet: () => {
  const { View } = jest.requireActual('react-native'); return <View testID="product-details" />;
} }));
const product: Product = { id: 'milk', name: 'Fresh Milk', weight: '1 L', price: 75, originalPrice: 100, isAvailable: true, storeId: 'store', localName: '', imageSeed: 'milk', rating: 0, ratingCount: '' };
beforeEach(() => mockAdd.mockClear());
it('shows real prices, discount and pack size; quick-add retains product identity', async () => {
  const view = await render(<BentoProductRow product={product} onOverlayChange={jest.fn()} />);
  expect(view.getByText('₹75')).toBeTruthy(); expect(view.getByText('₹100')).toBeTruthy();
  expect(view.getByText('25% OFF')).toHaveStyle({ color: '#00C451' });
  expect(view.getByText('Fresh Milk').props.numberOfLines).toBe(2); expect(view.getByText('1 L')).toBeTruthy();
  await fireEvent.press(view.getByLabelText('Add Fresh Milk to cart'), { stopPropagation: jest.fn() });
  expect(mockAdd).toHaveBeenCalledWith(expect.objectContaining({ productId: 'milk', price: 75, storeId: 'store' }));
});
it('disables unavailable products without hiding the add action', async () => {
  const view = await render(<BentoProductRow product={{ ...product, isAvailable: false }} onOverlayChange={jest.fn()} />);
  const add = view.getByLabelText('Add Fresh Milk to cart'); expect(add).toBeDisabled();
  await fireEvent.press(add, { stopPropagation: jest.fn() }); expect(mockAdd).not.toHaveBeenCalled();
});
it('opens required choices and pauses the carousel instead of silently choosing a pack', async () => {
  const pause = jest.fn();
  const view = await render(<BentoProductRow product={{ ...product, sizeOptions: ['1 L', '2 L'] }} onOverlayChange={pause} />);
  await fireEvent.press(view.getByLabelText('Add Fresh Milk to cart'), { stopPropagation: jest.fn() });
  expect(view.getByTestId('product-details')).toBeTruthy(); expect(mockAdd).not.toHaveBeenCalled();
  expect(pause).toHaveBeenLastCalledWith(true);
  await view.unmount(); expect(pause).toHaveBeenLastCalledWith(false);
});
it('does not invent discounts for a product without a higher original price', async () => {
  const view = await render(<BentoProductRow product={{ ...product, originalPrice: undefined }} onOverlayChange={jest.fn()} />);
  expect(view.queryByText(/OFF/)).toBeNull();
});
