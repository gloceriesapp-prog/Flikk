import { Alert } from 'react-native';
import { addToCart } from '../src/store/addToCart';
import { useCartStore } from '../src/store/useCartStore';

beforeEach(() => {
  useCartStore.getState().clear();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

it('prevents a direct chicken add without a selection and accepts an explicit choice', () => {
  const chicken = { id: 'chicken', productId: 'chicken', category: 'Chicken', name: 'Fresh Chicken', weight: '500 g', price: 120, storeId: 'shop' };
  addToCart(chicken);
  expect(useCartStore.getState().items).toHaveLength(0);
  expect(Alert.alert).toHaveBeenCalledWith('Choose cut size', expect.any(String));
  addToCart({ ...chicken, id: 'chicken#small', cutSize: 'small' });
  expect(useCartStore.getState().items[0]).toMatchObject({ cutSize: 'small', price: 120 });
});

it('keeps non-chicken products orderable without cuts', () => {
  addToCart({ id: 'fish', name: 'Fish', category: 'Fish', weight: '500 g', price: 120, storeId: 'shop' });
  expect(useCartStore.getState().items).toHaveLength(1);
  expect(Alert.alert).not.toHaveBeenCalled();
});
