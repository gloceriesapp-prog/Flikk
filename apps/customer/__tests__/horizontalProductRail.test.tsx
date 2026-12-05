import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';
import { HorizontalProductRail } from '../src/screens/home/products/HorizontalProductRail';
import type { Product } from '../src/screens/home/products/types';

it('mounts the visible cards first and exposes later products on horizontal scrolling', async () => {
  const products: Product[] = Array.from({ length: 40 }, (_, index) => ({
    id: String(index), name: `Product ${index}`, localName: '', weight: '1 kg', price: 10,
    rating: 0, ratingCount: '', imageSeed: '',
  }));
  const onAdd = jest.fn();
  const view = await render(<HorizontalProductRail products={products} cardWidth={100}
    renderProduct={product => <Pressable accessibilityRole="button" onPress={() => onAdd(product.id)}><Text>{product.name}</Text></Pressable>} />);
  expect(view.getByText('Product 0')).toBeTruthy();
  expect(view.queryByText('Product 39')).toBeNull();
  await fireEvent.press(view.getByText('Product 0'));
  expect(onAdd).toHaveBeenCalledWith('0');
  const list = view.getByTestId('horizontal-product-rail');
  await fireEvent(list, 'contentSizeChange', 4480, 200);
  await fireEvent(list, 'layout', { nativeEvent: { layout: { width: 360, height: 200 } } });
  await fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 4000, y: 0 }, layoutMeasurement: { width: 360, height: 200 }, contentSize: { width: 4480, height: 200 } } });
  await waitFor(() => expect(view.getByText('Product 39')).toBeTruthy());
  await fireEvent.press(view.getByText('Product 39'));
  expect(onAdd).toHaveBeenLastCalledWith('39');
});
